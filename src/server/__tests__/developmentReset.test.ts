import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { T3 } from '@devvit/shared-types/tid.js';
import {
  DEVELOPMENT_RESET_SUBREDDIT,
  executeDevelopmentReset,
  getDevelopmentResetPreview,
  type DevelopmentResetDeps,
  type DevelopmentResetRedditLike,
} from '../core/developmentReset.ts';
import { publishDevelopmentTestPostWithDeps } from '../core/developmentTestPublishing.ts';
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

const makePost = (
  id: T3,
  authorName: string,
  subredditName: string,
  title: string,
  createdAt: Date,
  deletePost: (id: T3) => void
) => ({
  id,
  authorName,
  subredditName,
  title,
  permalink: `/r/${subredditName}/comments/${id.slice(3)}/`,
  createdAt,
  delete: async () => deletePost(id),
});

const makeDeps = () => {
  const redisClient = new MemoryRedis();
  const deletedPostIds = new Set<T3>();
  const posts = [
    makePost(
      't3_test_001',
      'the-concealed-123',
      DEVELOPMENT_RESET_SUBREDDIT,
      'THE UNSEEN: CASE #001 — The Last Train',
      new Date('2026-11-27T08:20:00.000Z'),
      (id) => deletedPostIds.add(id)
    ),
    makePost(
      't3_preview_001',
      'the-concealed-123',
      DEVELOPMENT_RESET_SUBREDDIT,
      'THE UNSEEN: CASE #002 — The Midnight Gallery [Daily Detective Mystery]',
      new Date('2026-11-27T08:10:00.000Z'),
      (id) => deletedPostIds.add(id)
    ),
    makePost(
      't3_official_001',
      'the-concealed-123',
      DEVELOPMENT_RESET_SUBREDDIT,
      'THE UNSEEN: CASE #001 — The Last Train [Daily Detective Mystery]',
      new Date('2026-11-17T00:05:00.000Z'),
      (id) => deletedPostIds.add(id)
    ),
    makePost(
      't3_user_game_001',
      'someone-else',
      DEVELOPMENT_RESET_SUBREDDIT,
      'THE UNSEEN: fan post',
      new Date('2026-11-27T08:05:00.000Z'),
      (id) => deletedPostIds.add(id)
    ),
    makePost(
      't3_app_unrelated_001',
      'the-concealed-123',
      DEVELOPMENT_RESET_SUBREDDIT,
      'Unrelated app post',
      new Date('2026-11-27T08:00:00.000Z'),
      (id) => deletedPostIds.add(id)
    ),
  ];

  const redditClient: DevelopmentResetRedditLike = {
    getNewPosts: () => ({
      all: async () => posts.filter((post) => !deletedPostIds.has(post.id)),
    }),
    getPostById: async (postId) => {
      const post = posts.find((candidate) => candidate.id === postId);
      if (!post || deletedPostIds.has(postId)) {
        throw new Error(`Post not found: ${postId}`);
      }
      return post;
    },
  };
  const deps: DevelopmentResetDeps = {
    redditClient,
    redisClient,
    now: () => new Date('2026-11-27T08:25:00.000Z'),
  };

  return { deps, redisClient, deletedPostIds };
};

void describe('development subreddit reset', () => {
  void test('previews only app-authored game posts and exact development keys', async () => {
    const { deps, redisClient } = makeDeps();
    const devTestId = 'the_concealed_123_dev-20261127T070000Z';
    const runKey = RedisKeys.developmentTestRun(devTestId);
    const usedKey = RedisKeys.developmentTestCaseUsed(
      DEVELOPMENT_RESET_SUBREDDIT,
      0,
      'case-001'
    );
    const testPostMapping = RedisKeys.developmentTestPostToCase('t3_test_001');
    const previewPostMapping = RedisKeys.postToCase('t3_preview_001');
    const dailyPostKey = RedisKeys.dailyPost(CASE_LIBRARY['case-001']!.scheduledDate);
    await redisClient.set(runKey, JSON.stringify({ postId: 't3_test_001', caseId: 'case-001' }));
    await redisClient.set(usedKey, devTestId);
    await redisClient.set(testPostMapping, 'case-001');
    await redisClient.set(previewPostMapping, 'case-002');
    await redisClient.set(dailyPostKey, 't3_official_001');
    await redisClient.set(RedisKeys.postToCase('t3_official_001'), 'case-001');
    await redisClient.set(RedisKeys.playerProgress('user-1', 'case-001'), '{"isSubmitted":false}');

    const preview = await getDevelopmentResetPreview(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123'
    );

    assert.equal(preview.complete, true);
    assert.equal(preview.lockBusy, false);
    assert.deepEqual(
      preview.posts.map((post) => post.id),
      ['t3_test_001', 't3_preview_001']
    );
    assert.deepEqual(
      preview.protectedDailyPosts.map((post) => post.id),
      ['t3_official_001']
    );
    assert.ok(preview.redisKeys.includes(runKey));
    assert.ok(preview.redisKeys.includes(usedKey));
    assert.ok(preview.redisKeys.includes(testPostMapping));
    assert.ok(preview.redisKeys.includes(previewPostMapping));
    assert.ok(!preview.redisKeys.includes(dailyPostKey));
    assert.ok(!preview.redisKeys.includes(RedisKeys.postToCase('t3_official_001')));
    assert.ok(
      preview.redisKeyPatterns.some((pattern) =>
        pattern.startsWith('development_test_run:the_concealed_123_dev-{daily-noon-PKT-slot}')
      )
    );
    assert.ok(preview.protectedRedisKeyPatterns.includes('player:{userId}:{caseId}'));
  });

  void test('refuses to preview or execute outside the exact development subreddit', async () => {
    const { deps } = makeDeps();
    await assert.rejects(
      getDevelopmentResetPreview(deps, 'another_dev', 'the-concealed-123'),
      /restricted to r\/the_concealed_123_dev/
    );
    await assert.rejects(
      executeDevelopmentReset(
        deps,
        'the_concealed_123',
        'the-concealed-123',
        [],
        [],
        `RESET ${DEVELOPMENT_RESET_SUBREDDIT}`
      ),
      /restricted to r\/the_concealed_123_dev/
    );
  });

  void test('requires typed confirmation and refuses a stale preview without deleting anything', async () => {
    const { deps, deletedPostIds } = makeDeps();
    const preview = await getDevelopmentResetPreview(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123'
    );

    await assert.rejects(
      executeDevelopmentReset(
        deps,
        DEVELOPMENT_RESET_SUBREDDIT,
        'the-concealed-123',
        preview.posts.map((post) => post.id),
        preview.redisKeys,
        'RESET the_concealed_123'
      ),
      /Type RESET the_concealed_123_dev/
    );

    const staleResult = await executeDevelopmentReset(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123',
      ['t3_new_post'],
      preview.redisKeys,
      `RESET ${DEVELOPMENT_RESET_SUBREDDIT}`
    );
    assert.equal(staleResult.success, false);
    assert.match(staleResult.message, /inventory changed or is incomplete/);
    assert.equal(deletedPostIds.size, 0);
  });

  void test('blocks reset while development publishing holds its lock', async () => {
    const { deps, redisClient, deletedPostIds } = makeDeps();
    const lockKey = RedisKeys.developmentTestLock(DEVELOPMENT_RESET_SUBREDDIT);
    await redisClient.set(lockKey, 'scheduler-run');
    const preview = await getDevelopmentResetPreview(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123'
    );

    assert.equal(preview.lockBusy, true);
    await assert.rejects(
      executeDevelopmentReset(
        deps,
        DEVELOPMENT_RESET_SUBREDDIT,
        'the-concealed-123',
        preview.posts.map((post) => post.id),
        preview.redisKeys,
        `RESET ${DEVELOPMENT_RESET_SUBREDDIT}`
      ),
      /development publishing run is active/
    );
    assert.equal(deletedPostIds.size, 0);
  });

  void test('requires the exact reviewed preview and explicit confirmation before resetting', async () => {
    const { deps, redisClient, deletedPostIds } = makeDeps();
    const officialDailyKey = RedisKeys.dailyPost(CASE_LIBRARY['case-001']!.scheduledDate);
    await redisClient.set(officialDailyKey, 't3_official_001');
    await redisClient.set(RedisKeys.postToCase('t3_official_001'), 'case-001');
    await redisClient.set(
      RedisKeys.playerProgress('user-1', 'case-001'),
      '{"isSubmitted":false}'
    );
    await redisClient.set(RedisKeys.playerStats('user-1'), '{"currentStreak":4}');
    await redisClient.set(RedisKeys.allTimeLeaderboard(), '[{"username":"Detective"}]');
    const usedCaseKeys = ['case-001', 'case-002', 'case-003'].map((caseId) =>
      RedisKeys.developmentTestCaseUsed(DEVELOPMENT_RESET_SUBREDDIT, 1, caseId)
    );
    const previousIdentifier = 'the_concealed_123_dev-20261127T070000Z';
    const previousRunKey = RedisKeys.developmentTestRun(previousIdentifier);
    await redisClient.set(
      RedisKeys.developmentTestCycle(DEVELOPMENT_RESET_SUBREDDIT),
      '1'
    );
    await redisClient.set(
      RedisKeys.developmentTestLastCase(DEVELOPMENT_RESET_SUBREDDIT),
      'case-003'
    );
    await redisClient.set(
      RedisKeys.developmentTestPostToCase('t3_test_001'),
      'case-001'
    );
    await redisClient.set(
      RedisKeys.postToCase('t3_preview_001'),
      'case-002'
    );
    await redisClient.set(
      previousRunKey,
      JSON.stringify({ postId: 't3_test_001', caseId: 'case-001' })
    );
    for (const key of usedCaseKeys) await redisClient.set(key, previousIdentifier);
    const preview = await getDevelopmentResetPreview(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123'
    );
    const before = new Map(redisClient.values);

    const result = await executeDevelopmentReset(
      deps,
      DEVELOPMENT_RESET_SUBREDDIT,
      'the-concealed-123',
      preview.posts.map((post) => post.id),
      preview.redisKeys,
      `RESET ${DEVELOPMENT_RESET_SUBREDDIT}`
    );

    assert.equal(result.success, true);
    assert.deepEqual([...deletedPostIds], ['t3_test_001', 't3_preview_001']);
    assert.ok(!redisClient.values.has(RedisKeys.developmentTestPostToCase('t3_test_001')));
    assert.ok(!redisClient.values.has(RedisKeys.postToCase('t3_preview_001')));
    assert.equal(await redisClient.get(officialDailyKey), 't3_official_001');
    assert.equal(await redisClient.get(RedisKeys.postToCase('t3_official_001')), 'case-001');
    assert.equal(
      await redisClient.get(RedisKeys.developmentTestCycle(DEVELOPMENT_RESET_SUBREDDIT)),
      undefined
    );
    assert.equal(
      await redisClient.get(RedisKeys.developmentTestLastCase(DEVELOPMENT_RESET_SUBREDDIT)),
      undefined
    );
    assert.ok(!redisClient.values.has(previousRunKey));
    assert.ok(
      usedCaseKeys.every((key) => !redisClient.values.has(key))
    );
    assert.equal(
      await redisClient.get(RedisKeys.playerProgress('user-1', 'case-001')),
      before.get(RedisKeys.playerProgress('user-1', 'case-001'))
    );
    assert.equal(await redisClient.get(RedisKeys.playerStats('user-1')), '{"currentStreak":4}');
    assert.equal(
      await redisClient.get(RedisKeys.allTimeLeaderboard()),
      '[{"username":"Detective"}]'
    );

    const nextRun = await publishDevelopmentTestPostWithDeps(
      {
        redisClient,
        now: () => new Date('2026-11-27T08:30:00.000Z'),
        redditClient: {
          submitCustomPost: async () => ({ id: 't3_next_dev_test' }),
        },
      },
      DEVELOPMENT_RESET_SUBREDDIT
    );
    assert.equal(nextRun.caseId, 'case-001');
  });
});
