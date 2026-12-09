import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  releaseOwnedRedisLock,
  type RedisLike,
} from '../services/redisStore.ts';

class LockRedis implements RedisLike {
  readonly values = new Map<string, string>();
  beforeExec?: () => Promise<void>;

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
        await this.beforeExec?.();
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

void describe('owner-aware Redis lock release', () => {
  void test('releases a lock only when the stored owner matches', async () => {
    const redis = new LockRedis();
    redis.values.set('publish-lock', 'owner-1');

    const released = await releaseOwnedRedisLock(
      'publish-lock',
      'owner-1',
      redis
    );

    assert.equal(released, true);
    assert.equal(await redis.get('publish-lock'), undefined);
  });

  void test('does not delete a replacement lock after the original lease expires', async () => {
    const redis = new LockRedis();
    redis.values.set('publish-lock', 'expired-owner');
    redis.beforeExec = async () => {
      redis.values.set('publish-lock', 'replacement-owner');
    };

    const released = await releaseOwnedRedisLock(
      'publish-lock',
      'expired-owner',
      redis
    );

    assert.equal(released, false);
    assert.equal(await redis.get('publish-lock'), 'replacement-owner');
  });
});
