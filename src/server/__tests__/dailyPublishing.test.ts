import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  publishDailyPostWithDeps,
  resolveDailyCaseId,
  resolveNextProductionCaseId,
  type PublishDeps,
} from '../core/post.ts';
import { CASE_LIBRARY, getTodayPakistanDate } from '../services/caseLibrary.ts';
import {
  getCaseIdForPost,
  RedisKeys,
  setCaseIdForPost,
  type RedisLike,
} from '../services/redisStore.ts';

class MemoryRedis implements RedisLike {
  readonly values = new Map<string, string>();
  failNextSetKey: string | undefined;

  async get(key: string): Promise<string | undefined> {
    return this.values.get(key);
  }

  async set(
    key: string,
    value: string,
    options?: { nx?: boolean; xx?: boolean; expiration?: Date }
  ): Promise<string | undefined> {
    if (this.failNextSetKey === key) {
      this.failNextSetKey = undefined;
      throw new Error(`Simulated Redis set failure for ${key}`);
    }
    if (options?.nx && this.values.has(key)) return undefined;
    if (options?.xx && !this.values.has(key)) return undefined;
    this.values.set(key, value);
    return 'OK';
  }

  async del(...keys: string[]): Promise<void> {
    keys.forEach((key) => this.values.delete(key));
  }

  async incrBy(key: string, value: number): Promise<number> {
    const next = Number(this.values.get(key) ?? '0') + value;
    this.values.set(key, String(next));
    return next;
  }

  async watch(key: string) {
    const observedValue = this.values.get(key);
    const queuedKeys: string[] = [];
    let multiStarted = false;
    return {
      multi: async () => {
        multiStarted = true;
      },
      del: async (...keys: string[]) => {
        queuedKeys.push(...keys);
      },
      exec: async () => {
        if (!multiStarted) throw new Error('Transaction requires multi().');
        if (this.values.get(key) !== observedValue) return null;
        const deletedCount = queuedKeys.filter((queuedKey) =>
          this.values.has(queuedKey)
        ).length;
        queuedKeys.forEach((queuedKey) => this.values.delete(queuedKey));
        return [deletedCount];
      },
      discard: async () => {
        queuedKeys.length = 0;
        multiStarted = false;
      },
      unwatch: async () => {
        queuedKeys.length = 0;
        multiStarted = false;
      },
    };
  }
}

const makeDeps = (redisClient = new MemoryRedis()) => {
  if (redisClient.values.size === 0) {
    redisClient.values.set(RedisKeys.productionDailyLastCase(), '__start__');
    redisClient.values.set(RedisKeys.productionDailyLastDate(), '');
    redisClient.values.set(
      RedisKeys.productionDailyCursor(),
      JSON.stringify({ caseId: '__start__', date: '' })
    );
    redisClient.values.set(RedisKeys.productionDailyCursorVerified(), 'verified');
  }
  let submissions = 0;
  const submittedTitles: string[] = [];
  const deps: PublishDeps = {
    redisClient,
    now: () => new Date('2026-11-17T00:05:00.000Z'),
    redditClient: {
      submitCustomPost: async ({ title }) => {
        submittedTitles.push(title);
        return { id: `post-${++submissions}` };
      },
    },
  };
  return {
    deps,
    redisClient,
    getSubmissions: () => submissions,
    getSubmittedTitles: () => submittedTitles,
  };
};

void describe('daily mystery publishing', () => {
  void test('publishes the scheduled case and stores its permanent post mapping', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(result.success, true);
    assert.equal(result.caseId, 'case-001');
    assert.equal(result.postId, 'post-1');
    assert.equal(getSubmissions(), 1);
    assert.equal(await getCaseIdForPost('post-1', redisClient), 'case-001');
    assert.equal(await redisClient.get(RedisKeys.dailyPost('2026-11-17')), 'post-1');
    assert.equal(
      JSON.parse((await redisClient.get(RedisKeys.productionDailyPending()))!).status,
      'completed'
    );
  });

  void test('is idempotent when the scheduler retries on the same Pakistan date', async () => {
    const { deps, getSubmissions } = makeDeps();
    const first = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const retry = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(first.code, 'published');
    assert.equal(retry.code, 'already-published');
    assert.equal(retry.postId, first.postId);
    assert.equal(getSubmissions(), 1);
  });

  void test('assigns different scheduled cases to different dates and preserves older posts', async () => {
    const { deps, redisClient } = makeDeps();
    const yesterday = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const today = await publishDailyPostWithDeps(deps, undefined, '2026-11-18');

    assert.equal(yesterday.caseId, 'case-001');
    assert.equal(today.caseId, 'case-002');
    assert.notEqual(yesterday.postId, today.postId);
    assert.equal(await getCaseIdForPost(yesterday.postId!, redisClient), 'case-001');
    assert.equal(await getCaseIdForPost(today.postId!, redisClient), 'case-002');
  });

  void test('publishes and maps all 10 scheduled production cases exactly once', async () => {
    const { deps, redisClient, getSubmissions, getSubmittedTitles } = makeDeps();
    const expectedCaseIds = Array.from(
      { length: 10 },
      (_, index) => `case-${String(index + 1).padStart(3, '0')}`
    );
    const postIds = new Set<string>();

    for (let index = 0; index < expectedCaseIds.length; index += 1) {
      const expectedCaseId = expectedCaseIds[index]!;
      const expectedCase = CASE_LIBRARY[expectedCaseId]!;
      const scheduledDate = new Date(Date.UTC(2026, 10, 17 + index))
        .toISOString()
        .slice(0, 10);
      const pktMidnight = new Date(`${scheduledDate}T00:00:00+05:00`);

      assert.equal(getTodayPakistanDate(pktMidnight), scheduledDate);
      assert.equal(expectedCase.scheduledDate, scheduledDate);
      assert.ok(['published', 'scheduled'].includes(expectedCase.status));

      const first = await publishDailyPostWithDeps(deps, undefined, scheduledDate);
      const retry = await publishDailyPostWithDeps(deps, undefined, scheduledDate);

      assert.equal(first.success, true, `publish ${expectedCaseId}`);
      assert.equal(first.caseId, expectedCaseId);
      assert.equal(first.date, scheduledDate);
      assert.equal(retry.code, 'already-published');
      assert.equal(retry.postId, first.postId);
      assert.ok(first.postId);
      assert.ok(!postIds.has(first.postId));
      postIds.add(first.postId);
      assert.equal(await getCaseIdForPost(first.postId, redisClient), expectedCaseId);
      assert.equal(await redisClient.get(RedisKeys.dailyPost(scheduledDate)), first.postId);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestPostToCase(first.postId)),
        undefined
      );
      assert.equal(
        getSubmittedTitles()[index],
        `THE UNSEEN: ${expectedCase.caseNumber} — ${expectedCase.title} [Daily Detective Mystery]`
      );
      assert.ok(expectedCase.objects.length > 0, `${expectedCaseId} content is present`);
      assert.equal(getSubmissions(), index + 1);
    }

    assert.equal(postIds.size, 10);
    assert.equal(getSubmittedTitles().length, 10);

    const next = await publishDailyPostWithDeps(deps, undefined, '2026-11-27');
    assert.equal(next.caseId, 'case-001');
    assert.equal(getSubmissions(), 11);
  });

  void test('does not fall back to Case 001 when the date or explicit case is invalid', async () => {
    const { deps, getSubmissions } = makeDeps();

    const missingDate = await publishDailyPostWithDeps(deps, undefined, '2026-11-16');
    const invalidDate = await publishDailyPostWithDeps(deps, undefined, 'not-a-date');
    const invalidCase = await publishDailyPostWithDeps(deps, 'case-999', '2026-11-17');

    assert.equal(missingDate.code, 'no-case-scheduled');
    assert.equal(invalidDate.code, 'no-case-scheduled');
    assert.equal(invalidCase.code, 'case-not-found');
    assert.equal(getSubmissions(), 0);
  });

  void test('does not initialize an unverified production cursor from the calendar or case library', async () => {
    const redisClient = new MemoryRedis();
    redisClient.values.set('unrelated-state', 'present');
    const { deps, getSubmissions } = makeDeps(redisClient);

    const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(result.code, 'history-reconciliation-required');
    assert.match(result.message, /history has not been reconciled/i);
    assert.equal(getSubmissions(), 0);
    assert.equal(await redisClient.get(RedisKeys.productionDailyLastCase()), undefined);
  });

  void test('allows only one submission when two production runs race on the same PKT date', async () => {
    const { deps, getSubmissions } = makeDeps();

    const [first, second] = await Promise.all([
      publishDailyPostWithDeps(deps, undefined, '2026-11-17'),
      publishDailyPostWithDeps(deps, undefined, '2026-11-17'),
    ]);

    assert.equal(getSubmissions(), 1);
    assert.ok(
      [first.code, second.code].includes('published'),
      'one caller should publish the date'
    );
    assert.ok(
      [first.code, second.code].some(
        (code) => code === 'locked' || code === 'in-progress' || code === 'already-published'
      ),
      'the competing caller should be blocked or observe the existing post'
    );
  });

  void test('missed calendar dates do not skip the next production case', async () => {
    const { deps } = makeDeps();
    const first = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const nextSuccessfulDay = await publishDailyPostWithDeps(
      deps,
      undefined,
      '2026-11-20'
    );

    assert.equal(first.caseId, 'case-001');
    assert.equal(nextSuccessfulDay.caseId, 'case-002');
  });

  void test('does not overwrite an existing post-to-case association on retry', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    await redisClient.set(RedisKeys.dailyPost('2026-11-17'), 'existing-post');
    await setCaseIdForPost('existing-post', 'case-002', redisClient);

    const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(result.success, false);
    assert.equal(result.code, 'history-reconciliation-required');
    assert.equal(getSubmissions(), 0);
    assert.equal(await getCaseIdForPost('existing-post', redisClient), 'case-002');
  });

  void test('handles a missing post mapping and continues the library rotation after Case #010', async () => {
    const { redisClient } = makeDeps();
    assert.equal(await getCaseIdForPost('unmapped-post', redisClient), null);

    const nextCycle = resolveDailyCaseId('2026-11-27');
    assert.equal(nextCycle.caseId, 'case-001');
    assert.equal(nextCycle.code, undefined);
    assert.equal(resolveNextProductionCaseId('case-010').caseId, 'case-001');
  });

  void test('a failed Reddit request leaves a durable reservation and cannot skip or duplicate a case', async () => {
    const { deps, getSubmissions } = makeDeps();
    let attempts = 0;
    deps.redditClient.submitCustomPost = async () => {
      attempts += 1;
      throw new Error('Simulated Reddit failure');
    };

    const failed = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const pending = JSON.parse(
      (await deps.redisClient.get(RedisKeys.productionDailyPending()))!
    );
    const retry = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const nextDate = await publishDailyPostWithDeps(deps, undefined, '2026-11-18');

    assert.equal(failed.code, 'error');
    assert.equal(pending.lastError, 'Simulated Reddit failure');
    assert.equal(retry.code, 'in-progress');
    assert.equal(nextDate.code, 'in-progress');
    assert.match(nextDate.message, /unresolved reservation/);
    assert.equal(attempts, 1);
    assert.equal(getSubmissions(), 0);
  });

  void test('recovers a submitted production post after a mapping write fails without resubmitting', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    redisClient.failNextSetKey = RedisKeys.postToCase('post-1');

    const first = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
    const pendingAfterFailure = JSON.parse(
      (await redisClient.get(RedisKeys.productionDailyPending()))!
    );
    const retry = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(first.code, 'mapping-conflict');
    assert.match(pendingAfterFailure.lastError, /could not be mapped safely/);
    assert.equal(retry.code, 'already-published');
    assert.equal(retry.postId, 'post-1');
    assert.equal(getSubmissions(), 1);
    assert.equal(await getCaseIdForPost('post-1', redisClient), 'case-001');
    assert.equal(await redisClient.get(RedisKeys.dailyPost('2026-11-17')), 'post-1');
    assert.equal(
      JSON.parse((await redisClient.get(RedisKeys.productionDailyPending()))!).status,
      'completed'
    );
  });

  void test('does not publish when the production library has no eligible cases', async () => {
    const { deps, getSubmissions } = makeDeps();
    const previousStatuses = new Map<string, (typeof CASE_LIBRARY)[string]['status']>();
    for (const [caseId, caseData] of Object.entries(CASE_LIBRARY)) {
      previousStatuses.set(caseId, caseData.status);
      caseData.status = 'draft';
    }

    try {
      const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
      assert.equal(result.code, 'invalid-case-library');
      assert.match(result.message, /ineligible/);
      assert.equal(getSubmissions(), 0);
    } finally {
      for (const [caseId, previousStatus] of previousStatuses) {
        CASE_LIBRARY[caseId]!.status = previousStatus;
      }
    }
  });

  void test('refuses to skip unavailable production cases and publish a partial sequence', async () => {
    const { deps, getSubmissions } = makeDeps();
    const previousStatuses = new Map<string, (typeof CASE_LIBRARY)[string]['status']>();
    for (const [caseId, caseData] of Object.entries(CASE_LIBRARY)) {
      previousStatuses.set(caseId, caseData.status);
      if (!['case-001', 'case-002', 'case-003'].includes(caseId)) {
        caseData.status = 'draft';
      }
    }

    try {
      const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');
      assert.equal(result.code, 'invalid-case-library');
      assert.match(result.message, /Invalid or ineligible/);
      assert.equal(getSubmissions(), 0);
    } finally {
      for (const [caseId, previousStatus] of previousStatuses) {
        CASE_LIBRARY[caseId]!.status = previousStatus;
      }
    }
  });

  void test('explicit development previews never claim the daily post key', async () => {
    const { deps, redisClient } = makeDeps();
    const preview = await publishDailyPostWithDeps(deps, 'case-002', '2026-11-17');

    assert.equal(preview.success, true);
    assert.equal(await getCaseIdForPost(preview.postId!, redisClient), 'case-002');
    assert.equal(await redisClient.get(RedisKeys.dailyPost('2026-11-17')), undefined);
  });

  void test('uses Pakistan calendar boundaries, not the host timezone', () => {
    assert.equal(getTodayPakistanDate(new Date('2026-11-24T18:59:59.000Z')), '2026-11-24');
    assert.equal(getTodayPakistanDate(new Date('2026-11-24T19:00:00.000Z')), '2026-11-25');
  });
});
