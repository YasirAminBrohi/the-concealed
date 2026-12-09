import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { T3 } from '@devvit/shared-types/tid.js';
import {
  attachExistingProductionPost,
  inspectPendingProductionRun,
  releasePendingProductionReservation,
  type ProductionRecoveryDeps,
} from '../core/productionRecovery.ts';
import { CASE_LIBRARY } from '../services/caseLibrary.ts';
import { RedisKeys, type RedisLike } from '../services/redisStore.ts';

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

const pendingDate = '2026-11-17';
const postId = 't3_recovery_001' as T3;

const makeRecoveryFixture = () => {
  const redisClient = new MemoryRedis();
  const caseData = CASE_LIBRARY['case-001']!;
  const post = {
    id: postId,
    subredditName: 'the_concealed',
    authorName: 'the-concealed-123',
    title: `THE UNSEEN: ${caseData.caseNumber} — ${caseData.title} [Daily Detective Mystery]`,
    createdAt: new Date(`${pendingDate}T00:05:00.000Z`),
  };
  const pending = {
    date: pendingDate,
    caseId: 'case-001',
    status: 'pending' as const,
    reservationStatus: 'reserved' as const,
    recoveryStatus: 'none' as const,
    recoveryLog: [],
  };
  redisClient.values.set(
    RedisKeys.productionDailyCursor(),
    JSON.stringify({ caseId: '__start__', date: '' })
  );
  redisClient.values.set(RedisKeys.productionDailyLastCase(), '__start__');
  redisClient.values.set(RedisKeys.productionDailyLastDate(), '');
  redisClient.values.set(RedisKeys.productionDailyCursorVerified(), 'verified');
  redisClient.values.set(RedisKeys.productionDailyPending(), JSON.stringify(pending));

  let postLookups = 0;
  const deps: ProductionRecoveryDeps = {
    redisClient,
    redditClient: {
      getPostById: async () => {
        postLookups += 1;
        return post;
      },
    },
    appSlug: 'the-concealed-123',
    actor: 'verified-mod',
    authorized: true,
    now: () => new Date('2026-11-27T20:00:00.000Z'),
  };
  return {
    deps,
    redisClient,
    post,
    getPostLookups: () => postLookups,
  };
};

void describe('production pending-run recovery', () => {
  void test('inspects reservation details without mutating state', async () => {
    const { redisClient } = makeRecoveryFixture();
    const before = new Map(redisClient.values);

    const result = await inspectPendingProductionRun(redisClient);

    assert.equal(result.success, true);
    assert.equal(result.pending?.date, pendingDate);
    assert.equal(result.pending?.caseId, 'case-001');
    assert.equal(result.pending?.reservationStatus, 'reserved');
    assert.equal(result.pending?.postId, undefined);
    assert.deepEqual(redisClient.values, before);
  });

  void test('attaches a verified existing post without invoking publication and is idempotent', async () => {
    const { deps, redisClient, getPostLookups } = makeRecoveryFixture();

    const result = await attachExistingProductionPost(deps, {
      postId,
      actionId: 'attach-op-1',
    });
    const retry = await attachExistingProductionPost(deps, {
      postId,
      actionId: 'attach-op-1',
    });

    assert.equal(result.success, true);
    assert.equal(retry.success, true);
    assert.equal(getPostLookups(), 1);
    assert.equal(await redisClient.get(RedisKeys.dailyPost(pendingDate)), postId);
    assert.equal(await redisClient.get(RedisKeys.postToCase(postId)), 'case-001');
    assert.equal(
      JSON.parse((await redisClient.get(RedisKeys.productionDailyCursor()))!).caseId,
      'case-001'
    );
    const completed = JSON.parse(
      (await redisClient.get(RedisKeys.productionDailyPending()))!
    );
    assert.equal(completed.status, 'completed');
    assert.equal(completed.recoveryLog[0].actor, 'verified-mod');
  });

  void test('rejects a post whose subreddit, author, title, or creation date does not match', async () => {
    const { deps, redisClient, post } = makeRecoveryFixture();
    deps.redditClient.getPostById = async () => ({
      ...post,
      subredditName: 'another_subreddit',
    });

    const result = await attachExistingProductionPost(deps, {
      postId,
      actionId: 'attach-invalid',
    });

    assert.equal(result.success, false);
    assert.match(result.message, /could not be verified/);
    assert.equal(await redisClient.get(RedisKeys.dailyPost(pendingDate)), undefined);
  });

  void test('rejects recovery unless the server has authorized a moderator', async () => {
    const { deps, redisClient } = makeRecoveryFixture();
    deps.authorized = false;
    const before = new Map(redisClient.values);

    const result = await attachExistingProductionPost(deps, {
      postId,
      actionId: 'unauthorized-attach',
    });
    const release = await releasePendingProductionReservation(deps, {
      actionId: 'unauthorized-release',
      confirmedNotCreated: true,
      reason: 'checked',
    });

    assert.equal(result.success, false);
    assert.equal(release.success, false);
    assert.match(result.message, /Moderator access is required/);
    assert.deepEqual(redisClient.values, before);
  });

  void test('releases only an explicitly confirmed non-created reservation and keeps the cursor unchanged', async () => {
    const { deps, redisClient } = makeRecoveryFixture();

    const result = await releasePendingProductionReservation(deps, {
      actionId: 'release-op-1',
      confirmedNotCreated: true,
      reason: 'Verified in Reddit moderation log; no submission exists.',
    });
    const retry = await releasePendingProductionReservation(deps, {
      actionId: 'release-op-1',
      confirmedNotCreated: true,
      reason: 'same action',
    });

    assert.equal(result.success, true);
    assert.equal(retry.success, true);
    assert.equal(result.pending?.status, 'released');
    assert.equal(
      await redisClient.get(RedisKeys.productionDailyCursor()),
      JSON.stringify({ caseId: '__start__', date: '' })
    );
    assert.equal(await redisClient.get(RedisKeys.dailyPost(pendingDate)), undefined);
    assert.equal(await redisClient.get(RedisKeys.postToCase(postId)), undefined);
    assert.match(result.message, /cursor was not advanced/);
  });

  void test('will not release an ambiguous reservation without independent confirmation or after a post ID is known', async () => {
    const { deps, redisClient } = makeRecoveryFixture();
    const noConfirmation = await releasePendingProductionReservation(deps, {
      actionId: 'release-no',
      confirmedNotCreated: false,
      reason: '',
    });
    const raw = JSON.parse(
      (await redisClient.get(RedisKeys.productionDailyPending()))!
    );
    raw.postId = postId;
    raw.reservationStatus = 'post-id-known';
    await redisClient.set(RedisKeys.productionDailyPending(), JSON.stringify(raw));
    const postKnown = await releasePendingProductionReservation(deps, {
      actionId: 'release-known',
      confirmedNotCreated: true,
      reason: 'This must not override a known ID.',
    });

    assert.equal(noConfirmation.success, false);
    assert.equal(postKnown.success, false);
    assert.equal(await redisClient.get(RedisKeys.productionDailyPending()), JSON.stringify(raw));
  });

  void test('does not attach a post when the verified cursor is missing', async () => {
    const { deps, redisClient } = makeRecoveryFixture();
    await redisClient.del(RedisKeys.productionDailyCursorVerified());

    const result = await attachExistingProductionPost(deps, {
      postId,
      actionId: 'attach-before-history',
    });

    assert.equal(result.success, false);
    assert.match(result.message, /history has not been reconciled/i);
    assert.equal(await redisClient.get(RedisKeys.dailyPost(pendingDate)), undefined);
  });
});
