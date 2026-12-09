import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { T3 } from '@devvit/shared-types/tid.js';
import {
  applyProductionCursorMigration,
  getProductionHistoryReport,
  PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
  type ProductionReconciliationDeps,
} from '../core/productionReconciliation.ts';
import {
  CASE_LIBRARY,
  REQUIRED_PRODUCTION_CASE_IDS,
} from '../services/caseLibrary.ts';
import { RedisKeys, type RedisLike } from '../services/redisStore.ts';
import { PRODUCTION_PUBLISHING_SUBREDDIT } from '../core/publishingPolicy.ts';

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

  async mGet(keys: string[]): Promise<Array<string | null>> {
    return keys.map((key) => this.values.get(key) ?? null);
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

type HistoricalFixturePost = {
  id: T3;
  title: string;
  authorName: string;
  subredditName: string;
  createdAt: Date;
};

const makePost = (caseId: string, date: string, id: string): HistoricalFixturePost => {
  const caseData = CASE_LIBRARY[caseId]!;
  return {
    id: id as T3,
    title: `THE UNSEEN: ${caseData.caseNumber} — ${caseData.title} [Daily Detective Mystery]`,
    authorName: 'the-concealed-123',
    subredditName: PRODUCTION_PUBLISHING_SUBREDDIT,
    createdAt: new Date(`${date}T00:05:00.000Z`),
  };
};

const makeFixture = (posts: HistoricalFixturePost[]) => {
  const redisClient = new MemoryRedis();
  const redditClient = {
    getNewPosts: () => ({ all: async () => posts }),
  };
  const deps: ProductionReconciliationDeps = {
    redditClient,
    redisClient,
    appSlug: 'the-concealed-123',
    now: () => new Date('2026-11-27T10:00:00.000Z'),
  };
  return { deps, redisClient };
};

const addDailyRecord = async (
  redis: MemoryRedis,
  post: HistoricalFixturePost,
  date: string,
  caseId: string
): Promise<void> => {
  await redis.set(RedisKeys.dailyPost(date), post.id);
  await redis.set(RedisKeys.postToCase(post.id), caseId);
};

void describe('production history reconciliation', () => {
  void test('reports complete mapped history and migrates only the verified last case', async () => {
    const firstPost = makePost('case-001', '2026-11-17', 't3_history_001');
    const secondPost = makePost('case-002', '2026-11-18', 't3_history_002');
    const { deps, redisClient } = makeFixture([firstPost, secondPost]);
    await addDailyRecord(redisClient, firstPost, '2026-11-17', 'case-001');
    await addDailyRecord(redisClient, secondPost, '2026-11-18', 'case-002');

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );

    assert.equal(report.readyForMigration, true);
    assert.equal(report.redisMappingInventoryComplete, false);
    assert.equal(report.manualRedisInventoryRequired, true);
    assert.deepEqual(report.lastVerifiedProductionCase, {
      caseId: 'case-002',
      date: '2026-11-18',
    });

    const migrated = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
        verifiedCompleteHistory: true,
        verifiedNoUnindexedMappings: true,
      }
    );

    assert.equal(migrated.success, true);
    assert.deepEqual(migrated.cursor, {
      caseId: 'case-002',
      date: '2026-11-18',
    });
    assert.equal(
      await redisClient.get(RedisKeys.productionDailyLastCase()),
      'case-002'
    );
    assert.equal(
      await redisClient.get(RedisKeys.productionDailyCursorVerified()),
      'verified'
    );
    assert.equal(await redisClient.get(RedisKeys.postToCase(firstPost.id)), 'case-001');
    assert.equal(await redisClient.get(RedisKeys.postToCase(secondPost.id)), 'case-002');
  });

  void test('identifies daily records with missing mappings without guessing from dates', async () => {
    const post = makePost('case-001', '2026-11-17', 't3_missing_mapping');
    const { deps, redisClient } = makeFixture([post]);
    await redisClient.set(RedisKeys.dailyPost('2026-11-17'), post.id);

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );

    assert.equal(report.readyForMigration, false);
    assert.equal(report.lastVerifiedProductionCase, undefined);
    assert.ok(report.issues.some((issue) => issue.code === 'daily-post-missing-mapping'));
    assert.equal(await redisClient.get(RedisKeys.postToCase(post.id)), undefined);
  });

  void test('refuses to infer an empty history when Reddit contains an unindexed daily post', async () => {
    const post = makePost('case-001', '2026-11-17', 't3_unindexed_daily');
    const { deps, redisClient } = makeFixture([post]);

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );
    const migrated = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
        verifiedCompleteHistory: true,
        verifiedNoUnindexedMappings: true,
      }
    );

    assert.equal(report.readyForMigration, false);
    assert.ok(report.issues.some((issue) => issue.code === 'unindexed-daily-post'));
    assert.equal(migrated.success, false);
    assert.equal(await redisClient.get(RedisKeys.productionDailyCursor()), undefined);
  });

  void test('recognizes a verified pending post without treating it as historical cursor progress', async () => {
    const pendingPost = makePost('case-001', '2026-11-27', 't3_pending_post');
    const { deps, redisClient } = makeFixture([pendingPost]);
    const pendingState = JSON.stringify({
      date: '2026-11-27',
      caseId: 'case-001',
      status: 'pending',
      reservationStatus: 'post-id-known',
      recoveryStatus: 'none',
      recoveryLog: [],
      postId: pendingPost.id,
    });
    await redisClient.set(RedisKeys.productionDailyPending(), pendingState);

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );

    assert.equal(report.readyForMigration, true);
    assert.equal(report.lastVerifiedProductionCase, undefined);
    assert.equal(report.pendingReservation?.postId, pendingPost.id);
    assert.equal(
      report.issues.some((issue) => issue.code === 'unindexed-daily-post'),
      false
    );
    assert.equal(
      await redisClient.get(RedisKeys.productionDailyPending()),
      pendingState
    );
  });

  void test('blocks cursor migration while an active reservation has no known post ID', async () => {
    const { deps, redisClient } = makeFixture([]);
    await redisClient.set(
      RedisKeys.productionDailyPending(),
      JSON.stringify({
        date: '2026-11-27',
        caseId: 'case-001',
        status: 'pending',
        reservationStatus: 'reserved',
        recoveryStatus: 'none',
        recoveryLog: [],
      })
    );

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );
    const migrated = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
        verifiedCompleteHistory: true,
        verifiedNoUnindexedMappings: true,
      }
    );

    assert.equal(report.readyForMigration, false);
    assert.ok(
      report.issues.some((issue) => issue.code === 'pending-post-id-unknown')
    );
    assert.equal(migrated.success, false);
    assert.equal(await redisClient.get(RedisKeys.productionDailyCursor()), undefined);
  });

  void test('reports orphaned production post mappings', async () => {
    const post = makePost('case-001', '2026-11-17', 't3_orphan_mapping');
    const { deps, redisClient } = makeFixture([post]);
    await redisClient.set(RedisKeys.postToCase(post.id), 'case-001');

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );

    assert.equal(report.readyForMigration, false);
    assert.deepEqual(report.orphanMappings, [
      {
        postId: post.id,
        caseId: 'case-001',
        createdAt: post.createdAt.toISOString(),
      },
    ]);
    assert.ok(report.issues.some((issue) => issue.code === 'orphan-post-mapping'));
  });

  void test('rejects incorrect historical sequence assignments', async () => {
    const wrongPost = makePost('case-002', '2026-11-17', 't3_wrong_sequence');
    const { deps, redisClient } = makeFixture([wrongPost]);
    await addDailyRecord(redisClient, wrongPost, '2026-11-17', 'case-002');

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );

    assert.equal(report.readyForMigration, false);
    assert.ok(report.issues.some((issue) => issue.code === 'sequence-mismatch'));
    assert.equal(report.lastVerifiedProductionCase, undefined);
  });

  void test('requires explicit moderator attestations and stops when inventory is incomplete', async () => {
    const { deps, redisClient } = makeFixture([]);
    const missingConsent = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: '',
        verifiedCompleteHistory: false,
        verifiedNoUnindexedMappings: false,
      }
    );
    assert.equal(missingConsent.success, false);
    assert.equal(await redisClient.get(RedisKeys.productionDailyCursor()), undefined);

    const explicitEmptyHistory = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
        verifiedCompleteHistory: true,
        verifiedNoUnindexedMappings: true,
      }
    );
    assert.equal(explicitEmptyHistory.success, true);
    assert.deepEqual(explicitEmptyHistory.cursor, { caseId: '__start__' });
    assert.equal(
      await redisClient.get(RedisKeys.productionDailyCursor()),
      JSON.stringify({ caseId: '__start__', date: '' })
    );
  });

  void test('does not overwrite an existing mapping or inconsistent cursor', async () => {
    const post = makePost('case-001', '2026-11-17', 't3_conflicting_mapping');
    const { deps, redisClient } = makeFixture([post]);
    await addDailyRecord(redisClient, post, '2026-11-17', 'case-002');
    await redisClient.set(RedisKeys.productionDailyLastCase(), 'case-001');

    const report = await getProductionHistoryReport(
      deps,
      '2026-11-17',
      '2026-11-27'
    );
    const migrated = await applyProductionCursorMigration(
      deps,
      '2026-11-17',
      '2026-11-27',
      {
        confirmation: PRODUCTION_HISTORY_MIGRATION_CONFIRMATION,
        verifiedCompleteHistory: true,
        verifiedNoUnindexedMappings: true,
      }
    );

    assert.equal(report.readyForMigration, false);
    assert.equal(migrated.success, false);
    assert.equal(await redisClient.get(RedisKeys.postToCase(post.id)), 'case-002');
    assert.equal(await redisClient.get(RedisKeys.productionDailyCursor()), undefined);
  });

  void test('the production sequence library is exactly the required ten IDs', () => {
    assert.deepEqual(REQUIRED_PRODUCTION_CASE_IDS, [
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
    ]);
  });
});
