import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  publishDailyPostWithDeps,
  resolveDailyCaseId,
  type PublishDeps,
} from '../core/post.ts';
import { getTodayPakistanDate } from '../services/caseLibrary.ts';
import {
  getCaseIdForPost,
  RedisKeys,
  setCaseIdForPost,
  type RedisLike,
} from '../services/redisStore.ts';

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
}

const makeDeps = (redisClient = new MemoryRedis()) => {
  let submissions = 0;
  const deps: PublishDeps = {
    redisClient,
    now: () => new Date('2026-11-17T00:05:00.000Z'),
    redditClient: {
      submitCustomPost: async () => ({ id: `post-${++submissions}` }),
    },
  };
  return { deps, redisClient, getSubmissions: () => submissions };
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

  void test('does not overwrite an existing post-to-case association on retry', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    await redisClient.set(RedisKeys.dailyPost('2026-11-17'), 'existing-post');
    await setCaseIdForPost('existing-post', 'case-002', redisClient);

    const result = await publishDailyPostWithDeps(deps, undefined, '2026-11-17');

    assert.equal(result.success, false);
    assert.equal(result.code, 'mapping-conflict');
    assert.equal(getSubmissions(), 0);
    assert.equal(await getCaseIdForPost('existing-post', redisClient), 'case-002');
  });

  void test('handles a missing post mapping safely and reports case-library exhaustion explicitly', async () => {
    const { redisClient } = makeDeps();
    assert.equal(await getCaseIdForPost('unmapped-post', redisClient), null);

    const exhausted = resolveDailyCaseId('2026-11-20');
    assert.equal(exhausted.caseId, undefined);
    assert.equal(exhausted.code, 'no-case-scheduled');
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
