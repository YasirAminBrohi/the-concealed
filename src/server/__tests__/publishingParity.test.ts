import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { publishDailyPostWithDeps, type PublishDeps } from '../core/post.ts';
import {
  DEVELOPMENT_TEST_SLOT_MS,
  publishDevelopmentTestPostWithDeps,
} from '../core/developmentTestPublishing.ts';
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

void describe('development and production publishing parity', () => {
  void test('development concurrency allows only one post for a noon-PKT slot', async () => {
    const developmentRedis = new MemoryRedis();
    let submissions = 0;
    const deps = {
      redisClient: developmentRedis,
      now: () => new Date('2026-12-04T07:00:00.000Z'),
      redditClient: {
        submitCustomPost: async () => ({ id: `development-${++submissions}` }),
      },
    };

    const results = await Promise.all([
      publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123_dev'),
      publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123_dev'),
    ]);

    assert.equal(submissions, 1);
    assert.equal(results.filter((result) => result.success).length, 1);
    assert.ok(
      results.some(
        (result) =>
          result.code === 'in-progress' || result.code === 'already-published'
      )
    );
  });

  void test('both flows select the same sequential cases across missed days and wrap after Case 010', async () => {
    const productionRedis = new MemoryRedis();
    productionRedis.values.set(
      RedisKeys.productionDailyCursor(),
      JSON.stringify({ caseId: '__start__', date: '' })
    );
    productionRedis.values.set(RedisKeys.productionDailyCursorVerified(), 'verified');
    let productionPostNumber = 0;
    const productionDeps: PublishDeps = {
      redisClient: productionRedis,
      now: () => new Date('2026-11-17T19:00:00.000Z'),
      redditClient: {
        submitCustomPost: async () => ({ id: `production-${++productionPostNumber}` }),
      },
    };

    const developmentRedis = new MemoryRedis();
    let developmentPostNumber = 0;
    const developmentDeps = {
      redisClient: developmentRedis,
      now: () => new Date('2026-12-04T07:00:00.000Z'),
      redditClient: {
        submitCustomPost: async () => ({ id: `development-${++developmentPostNumber}` }),
      },
    };
    const developmentSubreddit = 'the_concealed_123_dev';
    const expectedCaseIds = Array.from(
      { length: 10 },
      (_, index) => `case-${String(index + 1).padStart(3, '0')}`
    );

    for (let index = 0; index < expectedCaseIds.length; index += 1) {
      const missedDaysOffset = index === 0 ? 0 : 1;
      const expectedCaseId = expectedCaseIds[index];
      const productionDate = new Date(
        Date.UTC(2026, 10, 17 + index + missedDaysOffset)
      )
        .toISOString()
        .slice(0, 10);
      const productionResult = await publishDailyPostWithDeps(
        productionDeps,
        undefined,
        productionDate
      );

      const developmentSlot = new Date(
        Date.UTC(2026, 11, 4, 7) +
          (index + missedDaysOffset) * DEVELOPMENT_TEST_SLOT_MS
      );
      const developmentResult = await publishDevelopmentTestPostWithDeps(
        { ...developmentDeps, now: () => developmentSlot },
        developmentSubreddit
      );

      assert.equal(productionResult.success, true);
      assert.equal(developmentResult.success, true);
      assert.equal(productionResult.caseId, expectedCaseId);
      assert.equal(developmentResult.caseId, expectedCaseId);
      assert.equal(
        await productionRedis.get(
          RedisKeys.postToCase(productionResult.postId!)
        ),
        expectedCaseId
      );
      assert.equal(
        await developmentRedis.get(
          RedisKeys.developmentTestPostToCase(developmentResult.postId!)
        ),
        expectedCaseId
      );
    }

    const productionWrap = await publishDailyPostWithDeps(
      productionDeps,
      undefined,
      '2026-12-01'
    );
    const developmentWrap = await publishDevelopmentTestPostWithDeps(
      {
        ...developmentDeps,
        now: () =>
          new Date(
            Date.UTC(2026, 11, 4, 7) +
              11 * DEVELOPMENT_TEST_SLOT_MS
          ),
      },
      developmentSubreddit
    );

    assert.equal(productionWrap.caseId, 'case-001');
    assert.equal(developmentWrap.caseId, 'case-001');
    assert.equal(
      [...productionRedis.values.keys()].some((key) =>
        key.startsWith('development_test_')
      ),
      false
    );
    assert.equal(
      [...developmentRedis.values.keys()].some(
        (key) =>
          key.startsWith('production_daily_') ||
          key.startsWith('daily_post:') ||
          key.startsWith('post_case:')
      ),
      false
    );
  });
});
