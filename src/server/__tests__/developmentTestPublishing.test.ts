import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';
import {
  DEVELOPMENT_TEST_SLOT_MS,
  MINIMUM_DEVELOPMENT_TEST_CASES,
  getDevelopmentTestIdentifier,
  publishDevelopmentTestPostWithDeps,
} from '../core/developmentTestPublishing.ts';
import {
  getCaseIdForPost,
  RedisKeys,
  type RedisLike,
} from '../services/redisStore.ts';
import { CASE_LIBRARY } from '../services/caseLibrary.ts';

class MemoryRedis implements RedisLike {
  readonly values = new Map<string, string>();

  async get(key: string): Promise<string | undefined> {
    return this.values.get(key);
  }

  async set(
    key: string,
    value: string,
    options?: { nx?: boolean; xx?: boolean; expiration?: Date }
  ): Promise<string | undefined> {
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

const makeDeps = (redisClient = new MemoryRedis(), runTime = new Date('2026-11-27T08:20:00.000Z')) => {
  let submissions = 0;
  const submittedTitles: string[] = [];
  const deps = {
    redisClient,
    now: () => runTime,
    redditClient: {
      submitCustomPost: async ({ title }: { title: string }) => {
        submissions += 1;
        submittedTitles.push(title);
        return { id: `test-post-${submissions}`, title };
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

void describe('development test publishing', () => {
  void test('refuses to rotate an incomplete library instead of repeating only the first three cases', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    const previousStatuses = new Map<string, (typeof CASE_LIBRARY)[string]['status']>();
    for (const [caseId, caseData] of Object.entries(CASE_LIBRARY)) {
      previousStatuses.set(caseId, caseData.status);
      if (!['case-001', 'case-002', 'case-003'].includes(caseId)) {
        caseData.status = 'draft';
      }
    }

    try {
      assert.equal(MINIMUM_DEVELOPMENT_TEST_CASES, 10);
      const result = await publishDevelopmentTestPostWithDeps(
        deps,
        'the_concealed_123_dev'
      );
      const retry = await publishDevelopmentTestPostWithDeps(
        deps,
        'the_concealed_123_dev'
      );

      assert.equal(result.code, 'insufficient-cases');
      assert.match(result.message, /at least 10 eligible cases; found 3/);
      assert.equal(retry.code, 'insufficient-cases');
      assert.equal(getSubmissions(), 0);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestRun(result.identifier)),
        'insufficient-cases:3'
      );
    } finally {
      for (const [caseId, previousStatus] of previousStatuses) {
        CASE_LIBRARY[caseId]!.status = previousStatus;
      }
    }
  });

  void test('configures daily noon-PKT development runs and midnight PKT production publishing', async () => {
    const config = JSON.parse(
      await readFile(new URL('../../../devvit.json', import.meta.url), 'utf8')
    );

    assert.equal(config.scheduler.tasks['development-test-publish'].cron, '0 7 * * *');
    assert.equal(config.scheduler.tasks['daily-publish'].cron, '0 19 * * *');
    assert.equal(
      config.scheduler.tasks['development-test-publish'].endpoint,
      '/internal/scheduler/development-test-publish'
    );
    assert.equal(config.dev.subreddit, 'the_concealed_123_dev');
  });

  void test('generates one unique identifier per subreddit and noon-PKT daily slot', () => {
    const first = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-12-04T06:59:59.000Z')
    );
    const retry = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-12-04T06:59:59.999Z')
    );
    const next = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-12-04T07:00:00.000Z')
    );

    assert.equal(first, retry);
    assert.notEqual(first, next);
    assert.match(first, /^the_concealed_123_dev-20261203T070000Z$/);
    assert.match(next, /^the_concealed_123_dev-20261204T070000Z$/);
    assert.equal(DEVELOPMENT_TEST_SLOT_MS, 24 * 60 * 60 * 1000);
  });

  void test('never submits a development test in a production subreddit', async () => {
    const { deps, getSubmissions } = makeDeps();

    const result = await publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123');

    assert.equal(result.code, 'not-development-subreddit');
    assert.equal(getSubmissions(), 0);
  });

  void test('retries do not duplicate posts or modify official mappings and player data', async () => {
    const { deps, redisClient, getSubmissions, getSubmittedTitles } = makeDeps();
    const officialDailyKey = RedisKeys.dailyPost('2026-11-27');
    const officialMappingKey = RedisKeys.postToCase('official-post');
    const playerProgressKey = RedisKeys.playerProgress('user-1', 'case-001');
    const playerStatsKey = RedisKeys.playerStats('user-1');
    const leaderboardKey = RedisKeys.dailyLeaderboard('2026-11-27');
    const allTimeLeaderboardKey = RedisKeys.allTimeLeaderboard();
    await redisClient.set(officialDailyKey, 'official-post');
    await redisClient.set(officialMappingKey, 'case-001');
    await redisClient.set(playerProgressKey, '{"caseId":"case-001","isSubmitted":false}');
    await redisClient.set(playerStatsKey, '{"currentStreak":4,"longestStreak":7}');
    await redisClient.set(leaderboardKey, '[{"username":"Detective","score":82}]');
    await redisClient.set(allTimeLeaderboardKey, '[{"username":"Detective","score":90}]');
    const officialDataBefore = new Map(redisClient.values);

    const first = await publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123_dev');
    const retry = await publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123_dev');

    assert.equal(first.success, true);
    assert.equal(first.code, 'published');
    assert.equal(retry.code, 'already-published');
    assert.equal(retry.postId, first.postId);
    assert.equal(retry.identifier, first.identifier);
    assert.equal(getSubmissions(), 1);
    assert.deepEqual(getSubmittedTitles(), ['THE UNSEEN: CASE #001 — The Last Train']);
    assert.equal(await getCaseIdForPost(first.postId!, redisClient), first.caseId);
    assert.equal(await redisClient.get(RedisKeys.developmentTestPostToCase(first.postId!)), first.caseId);
    assert.equal(await redisClient.get(RedisKeys.postToCase(first.postId!)), undefined);
    assert.equal(await redisClient.get(RedisKeys.productionDailyLastCase()), undefined);
    assert.equal(await redisClient.get(RedisKeys.productionDailyLastDate()), undefined);
    assert.equal(await redisClient.get(RedisKeys.productionDailyPending()), undefined);
    assert.equal(await redisClient.get(officialDailyKey), 'official-post');
    assert.equal(await redisClient.get(officialMappingKey), 'case-001');
    assert.equal(
      await redisClient.get(playerProgressKey),
      '{"caseId":"case-001","isSubmitted":false}'
    );
    assert.equal(
      await redisClient.get(playerStatsKey),
      '{"currentStreak":4,"longestStreak":7}'
    );
    assert.equal(await redisClient.get(leaderboardKey), '[{"username":"Detective","score":82}]');
    assert.equal(
      await redisClient.get(allTimeLeaderboardKey),
      '[{"username":"Detective","score":90}]'
    );
    for (const [key, value] of officialDataBefore) {
      assert.equal(await redisClient.get(key), value, `official Redis entry ${key} is unchanged`);
    }
  });

  void test('publishes 10 distinct cases in successive daily noon-PKT slots and wraps without skips', async () => {
    const { deps, redisClient, getSubmissions, getSubmittedTitles } = makeDeps();
    const subredditName = 'the_concealed_123_dev';
    const expectedCaseIds = [
      'case-001',
      'case-002',
      'case-003',
      'case-004',
      'case-005',
      'case-006',
      'case-007',
      'case-008',
      'case-009',
      'case-010',
    ];
    const firstRunAt = new Date('2026-12-04T07:00:00.000Z');
    const identifiers = new Set<string>();
    const postIds = new Set<string>();

    for (let index = 0; index < expectedCaseIds.length; index += 1) {
      const expectedCaseId = expectedCaseIds[index]!;
      const expectedCase = CASE_LIBRARY[expectedCaseId]!;
      const runAt = new Date(firstRunAt.getTime() + index * DEVELOPMENT_TEST_SLOT_MS);
      const runDeps = { ...deps, now: () => runAt };
      const result = await publishDevelopmentTestPostWithDeps(runDeps, subredditName);
      const retry = await publishDevelopmentTestPostWithDeps(runDeps, subredditName);

      assert.equal(result.success, true, `${expectedCaseId} should publish`);
      assert.equal(result.caseId, expectedCaseId);
      assert.equal(result.identifier, getDevelopmentTestIdentifier(subredditName, runAt));
      assert.equal(retry.code, 'already-published');
      assert.equal(retry.postId, result.postId);
      assert.ok(result.postId);
      assert.ok(!identifiers.has(result.identifier));
      assert.ok(!postIds.has(result.postId));
      identifiers.add(result.identifier);
      postIds.add(result.postId);
      assert.equal(await getCaseIdForPost(result.postId, redisClient), expectedCaseId);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestPostToCase(result.postId)),
        expectedCaseId
      );
      assert.equal(await redisClient.get(RedisKeys.postToCase(result.postId)), undefined);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestCaseUsed(subredditName, 0, expectedCaseId)),
        result.identifier
      );
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestLastCase(subredditName)),
        expectedCaseId
      );
      assert.equal(
        getSubmittedTitles()[index],
        `THE UNSEEN: ${expectedCase.caseNumber} — ${expectedCase.title}`
      );
      assert.ok(expectedCase.objects.length > 0, `${expectedCaseId} content is present`);
      assert.equal(getSubmissions(), index + 1);
    }

    const nextRunAt = new Date(
      firstRunAt.getTime() + expectedCaseIds.length * DEVELOPMENT_TEST_SLOT_MS
    );
    const wrapped = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => nextRunAt },
      subredditName
    );
    assert.equal(wrapped.caseId, 'case-001');
    assert.equal(await redisClient.get(RedisKeys.developmentTestCycle(subredditName)), '1');
    assert.equal(getSubmissions(), 11);
  });

  void test('continues correctly from existing rotation markers', async () => {
    const redisClient = new MemoryRedis();
    const { deps } = makeDeps(redisClient);
    for (const usedId of [
      'case-002',
      'case-003',
      'case-004',
      'case-005',
      'case-006',
      'case-007',
      'case-008',
      'case-009',
      'case-010',
    ]) {
      await redisClient.set(
        RedisKeys.developmentTestCaseUsed('the_concealed_123_dev', 0, usedId),
        `previous-run-${usedId}`
      );
    }

    const first = await publishDevelopmentTestPostWithDeps(
      deps,
      'the_concealed_123_dev'
    );
    const second = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-28T08:20:00.000Z') },
      'the_concealed_123_dev'
    );
    const third = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-29T08:20:00.000Z') },
      'the_concealed_123_dev'
    );
    const fourth = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-30T08:20:00.000Z') },
      'the_concealed_123_dev'
    );

    assert.deepEqual(
      [first.caseId, second.caseId, third.caseId, fourth.caseId],
      ['case-001', 'case-002', 'case-003', 'case-004']
    );
  });

  void test('keeps strict case order when Redis contains legacy used-case markers', async () => {
    const redisClient = new MemoryRedis();
    const { deps } = makeDeps(redisClient);
    const subredditName = 'the_concealed_123_dev';
    const expectedCaseIds = [
      'case-004',
      'case-005',
      'case-006',
      'case-007',
      'case-008',
      'case-009',
      'case-010',
      'case-001',
      'case-002',
      'case-003',
    ];

    await redisClient.set(RedisKeys.developmentTestCycle(subredditName), '0');
    await redisClient.set(
      RedisKeys.developmentTestLastCase(subredditName),
      'case-003'
    );
    for (const usedCaseId of ['case-001', 'case-002', 'case-003']) {
      await redisClient.set(
        RedisKeys.developmentTestCaseUsed(subredditName, 0, usedCaseId),
        `legacy-run-${usedCaseId}`
      );
    }

    for (let index = 0; index < expectedCaseIds.length; index += 1) {
      const runAt = new Date(
        Date.parse('2026-12-04T15:30:00.000Z') + index * DEVELOPMENT_TEST_SLOT_MS
      );
      const result = await publishDevelopmentTestPostWithDeps(
        { ...deps, now: () => runAt },
        subredditName
      );

      assert.equal(result.caseId, expectedCaseIds[index]);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestCycle(subredditName)),
        index < 7 ? '0' : '1'
      );
    }
  });

  void test('publishes nothing when no eligible validated cases are available', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    const previousStatuses = new Map<string, (typeof CASE_LIBRARY)[string]['status']>();
    for (const [caseId, caseData] of Object.entries(CASE_LIBRARY)) {
      previousStatuses.set(caseId, caseData.status);
      caseData.status = caseId === 'case-002' ? 'archived' : 'draft';
    }

    try {
      const result = await publishDevelopmentTestPostWithDeps(
        deps,
        'the_concealed_123_dev'
      );

      assert.equal(result.code, 'no-eligible-case');
      assert.equal(getSubmissions(), 0);
      assert.equal(
        await redisClient.get(RedisKeys.developmentTestRun(result.identifier)),
        'no-eligible-case'
      );
    } finally {
      for (const [caseId, previousStatus] of previousStatuses) {
        CASE_LIBRARY[caseId]!.status = previousStatus;
      }
    }
  });
});
