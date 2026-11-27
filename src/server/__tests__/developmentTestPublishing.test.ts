import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';
import {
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
  void test('uses the 10-minute development schedule while preserving the daily production schedule', async () => {
    const config = JSON.parse(
      await readFile(new URL('../../../devvit.json', import.meta.url), 'utf8')
    );

    assert.equal(config.scheduler.tasks['development-test-publish'].cron, '*/10 * * * *');
    assert.equal(config.scheduler.tasks['daily-publish'].cron, '5 0 * * *');
    assert.equal(
      config.scheduler.tasks['development-test-publish'].endpoint,
      '/internal/scheduler/development-test-publish'
    );
  });

  void test('generates one unique identifier per subreddit and ten-minute slot', () => {
    const first = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-11-27T08:20:05.000Z')
    );
    const retry = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-11-27T08:29:59.000Z')
    );
    const next = getDevelopmentTestIdentifier(
      'the_concealed_123_dev',
      new Date('2026-11-27T08:30:00.000Z')
    );

    assert.equal(first, retry);
    assert.notEqual(first, next);
    assert.match(first, /^the_concealed_123_dev-20261127T082000Z$/);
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

  void test('rotates 001, 002, and 003 cyclically, including officially published Case 001', async () => {
    const { deps, getSubmissions } = makeDeps();
    const first = await publishDevelopmentTestPostWithDeps(deps, 'the_concealed_123_dev');
    const second = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:30:00.000Z') },
      'the_concealed_123_dev'
    );
    const third = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:40:00.000Z') },
      'the_concealed_123_dev'
    );
    const fourth = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:50:00.000Z') },
      'the_concealed_123_dev'
    );

    assert.equal(first.caseId, 'case-001');
    assert.equal(second.caseId, 'case-002');
    assert.equal(third.caseId, 'case-003');
    assert.equal(fourth.caseId, 'case-001');
    assert.equal(getSubmissions(), 4);
  });

  void test('continues correctly from existing Case 002 and 003 rotation markers', async () => {
    const redisClient = new MemoryRedis();
    const { deps } = makeDeps(redisClient);
    await redisClient.set(
      RedisKeys.developmentTestCaseUsed('the_concealed_123_dev', 0, 'case-002'),
      'previous-run-002'
    );
    await redisClient.set(
      RedisKeys.developmentTestCaseUsed('the_concealed_123_dev', 0, 'case-003'),
      'previous-run-003'
    );

    const first = await publishDevelopmentTestPostWithDeps(
      deps,
      'the_concealed_123_dev'
    );
    const second = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:30:00.000Z') },
      'the_concealed_123_dev'
    );
    const third = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:40:00.000Z') },
      'the_concealed_123_dev'
    );
    const fourth = await publishDevelopmentTestPostWithDeps(
      { ...deps, now: () => new Date('2026-11-27T08:50:00.000Z') },
      'the_concealed_123_dev'
    );

    assert.deepEqual(
      [first.caseId, second.caseId, third.caseId, fourth.caseId],
      ['case-001', 'case-002', 'case-003', 'case-001']
    );
  });

  void test('publishes nothing when no eligible validated cases are available', async () => {
    const { deps, redisClient, getSubmissions } = makeDeps();
    const previousStatuses = {
      case001: CASE_LIBRARY['case-001']!.status,
      case002: CASE_LIBRARY['case-002']!.status,
      case003: CASE_LIBRARY['case-003']!.status,
    };
    CASE_LIBRARY['case-001']!.status = 'draft';
    CASE_LIBRARY['case-002']!.status = 'archived';
    CASE_LIBRARY['case-003']!.status = 'draft';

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
      CASE_LIBRARY['case-001']!.status = previousStatuses.case001;
      CASE_LIBRARY['case-002']!.status = previousStatuses.case002;
      CASE_LIBRARY['case-003']!.status = previousStatuses.case003;
    }
  });
});
