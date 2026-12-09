import { CASE_LIBRARY, ORDERED_CASE_IDS } from '../services/caseLibrary.ts';
import {
  RedisKeys,
  releaseOwnedRedisLock,
  setDevelopmentTestCaseIdForPost,
  type RedisLike,
} from '../services/redisStore.ts';
import { isDevelopmentSubreddit } from './publishingPolicy.ts';

type RedditLike = {
  submitCustomPost: (opts: { title: string }) => Promise<{ id: string }>;
};

type DevelopmentTestPublishDeps = {
  redditClient: RedditLike;
  redisClient: RedisLike;
  now: () => Date;
};

export type DevelopmentTestPublishResult = {
  success: boolean;
  identifier: string;
  postId?: string;
  caseId?: string;
  code:
    | 'published'
    | 'already-published'
    | 'in-progress'
    | 'no-eligible-case'
    | 'insufficient-cases'
    | 'not-development-subreddit'
    | 'error';
  message: string;
};

const DEV_TEST_LOCK_TTL_MS = 5 * 60 * 1000;
export const DEVELOPMENT_TEST_RUN_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
export const DEVELOPMENT_TEST_SLOT_MS = 24 * 60 * 60 * 1000;
export const MINIMUM_DEVELOPMENT_TEST_CASES = 10;
const DEVELOPMENT_TEST_SLOT_ANCHOR_MS = Date.UTC(1970, 0, 1, 7);

export const getDevelopmentTestSlotStartMs = (timestampMs: number): number =>
  DEVELOPMENT_TEST_SLOT_ANCHOR_MS +
  Math.floor(
    (timestampMs - DEVELOPMENT_TEST_SLOT_ANCHOR_MS) / DEVELOPMENT_TEST_SLOT_MS
  ) *
    DEVELOPMENT_TEST_SLOT_MS;

export const getDevelopmentTestIdentifier = (subredditName: string, now: Date): string => {
  const slotStart = getDevelopmentTestSlotStartMs(now.getTime());
  const slot = new Date(slotStart).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return `${subredditName.toLowerCase()}-${slot}`;
};

const parsePriorRun = (
  identifier: string,
  priorRun: string
): DevelopmentTestPublishResult => {
  if (priorRun === 'no-eligible-case') {
    return {
      success: false,
      identifier,
      code: 'no-eligible-case',
      message: 'No validated development test cases are eligible for publication.',
    };
  }
  if (priorRun.startsWith('insufficient-cases:')) {
    const eligibleCount = priorRun.slice('insufficient-cases:'.length);
    return {
      success: false,
      identifier,
      code: 'insufficient-cases',
      message: `Development test rotation requires at least ${MINIMUM_DEVELOPMENT_TEST_CASES} eligible cases; found ${eligibleCount}.`,
    };
  }

  try {
    const published: unknown = JSON.parse(priorRun);
    if (
      typeof published === 'object' &&
      published !== null &&
      'postId' in published &&
      'caseId' in published &&
      typeof published.postId === 'string' &&
      typeof published.caseId === 'string'
    ) {
      return {
        success: true,
        identifier,
        postId: published.postId,
        caseId: published.caseId,
        code: 'already-published',
        message: `Development test ${identifier} was already published as ${published.postId}.`,
      };
    }
  } catch {
    // A pending marker is intentionally retained to prevent a retried run
    // from submitting a duplicate if the original result was interrupted.
  }

  return {
    success: false,
    identifier,
    code: 'in-progress',
    message: `Development test ${identifier} is already in progress; no duplicate was submitted.`,
  };
};

export const publishDevelopmentTestPostWithDeps = async (
  deps: DevelopmentTestPublishDeps,
  subredditName: string | undefined
): Promise<DevelopmentTestPublishResult> => {
  const identifier = getDevelopmentTestIdentifier(subredditName ?? 'unknown_dev', deps.now());
  if (!subredditName || !isDevelopmentSubreddit(subredditName)) {
    return {
      success: false,
      identifier,
      code: 'not-development-subreddit',
      message: 'Development test publishing is only available in subreddits ending in _dev.',
    };
  }

  const normalizedSubreddit = subredditName.toLowerCase();
  const runKey = RedisKeys.developmentTestRun(identifier);
  const lockKey = RedisKeys.developmentTestLock(normalizedSubreddit);
  const existingRun = await deps.redisClient.get(runKey);
  if (existingRun) return parsePriorRun(identifier, existingRun);

  const lockAcquired = await deps.redisClient.set(lockKey, identifier, {
    nx: true,
    expiration: new Date(deps.now().getTime() + DEV_TEST_LOCK_TTL_MS),
  });
  if (!lockAcquired) {
    const runAfterLock = await deps.redisClient.get(runKey);
    return runAfterLock
      ? parsePriorRun(identifier, runAfterLock)
      : {
          success: false,
          identifier,
          code: 'in-progress',
          message: `Another development test publication is in progress in r/${normalizedSubreddit}.`,
        };
  }

  try {
    const runAfterLock = await deps.redisClient.get(runKey);
    if (runAfterLock) return parsePriorRun(identifier, runAfterLock);

    const runReserved = await deps.redisClient.set(runKey, 'pending', {
      nx: true,
      expiration: new Date(deps.now().getTime() + DEVELOPMENT_TEST_RUN_RETENTION_MS),
    });
    if (!runReserved) {
      const currentRun = await deps.redisClient.get(runKey);
      return currentRun
        ? parsePriorRun(identifier, currentRun)
        : {
            success: false,
            identifier,
            code: 'in-progress',
            message: `Development test ${identifier} could not be safely reserved.`,
          };
    }

    const eligibleCases = ORDERED_CASE_IDS.filter((caseId) => {
      const caseData = CASE_LIBRARY[caseId];
      return (
        caseData?.status === 'approved' ||
        caseData?.status === 'scheduled' ||
        caseData?.status === 'published'
      );
    });

    if (eligibleCases.length === 0) {
      await deps.redisClient.set(runKey, 'no-eligible-case', {
        expiration: new Date(deps.now().getTime() + DEVELOPMENT_TEST_RUN_RETENTION_MS),
      });
      return {
        success: false,
        identifier,
        code: 'no-eligible-case',
        message: 'No validated development test cases are eligible for publication.',
      };
    }

    if (eligibleCases.length < MINIMUM_DEVELOPMENT_TEST_CASES) {
      const message = `Development test rotation requires at least ${MINIMUM_DEVELOPMENT_TEST_CASES} eligible cases; found ${eligibleCases.length}.`;
      await deps.redisClient.set(
        runKey,
        `insufficient-cases:${eligibleCases.length}`,
        { expiration: new Date(deps.now().getTime() + DEVELOPMENT_TEST_RUN_RETENTION_MS) }
      );
      return {
        success: false,
        identifier,
        code: 'insufficient-cases',
        message,
      };
    }

    const storedCycle = Number((await deps.redisClient.get(
      RedisKeys.developmentTestCycle(normalizedSubreddit)
    )) ?? '0');
    let cycle = Number.isSafeInteger(storedCycle) && storedCycle >= 0 ? storedCycle : 0;
    const lastCaseId = await deps.redisClient.get(
      RedisKeys.developmentTestLastCase(normalizedSubreddit)
    );
    const lastCaseIndex = lastCaseId ? eligibleCases.indexOf(lastCaseId) : -1;
    if (lastCaseIndex === eligibleCases.length - 1) {
      cycle = await deps.redisClient.incrBy(
        RedisKeys.developmentTestCycle(normalizedSubreddit),
        1
      );
    }
    const caseId = eligibleCases[(lastCaseIndex + 1) % eligibleCases.length]!;

    await deps.redisClient.set(
      RedisKeys.developmentTestCaseUsed(normalizedSubreddit, cycle, caseId),
      identifier
    );
    await deps.redisClient.set(
      RedisKeys.developmentTestLastCase(normalizedSubreddit),
      caseId
    );

    const caseData = CASE_LIBRARY[caseId];
    if (!caseData) {
      return {
        success: false,
        identifier,
        code: 'error',
        message: `Validated development test case ${caseId} is missing from the case library.`,
      };
    }

    const post = await deps.redditClient.submitCustomPost({
      title: `THE UNSEEN: ${caseData.caseNumber} — ${caseData.title}`,
    });
    const mappingResult = await setDevelopmentTestCaseIdForPost(
      post.id,
      caseId,
      deps.redisClient
    );
    if (mappingResult !== 'set' && mappingResult !== 'exists-same') {
      return {
        success: false,
        identifier,
        postId: post.id,
        caseId,
        code: 'error',
        message: `Development post ${post.id} could not be mapped safely; its run reservation prevents duplicate submission.`,
      };
    }

    await deps.redisClient.set(
      runKey,
      JSON.stringify({ postId: post.id, caseId }),
      { expiration: new Date(deps.now().getTime() + DEVELOPMENT_TEST_RUN_RETENTION_MS) }
    );

    return {
      success: true,
      identifier,
      postId: post.id,
      caseId,
      code: 'published',
      message: `Published development test ${identifier}: ${caseData.caseNumber} as ${post.id}.`,
    };
  } catch (error) {
    console.error(`[THE UNSEEN DEV TEST] Failed publication ${identifier}:`, error);
    return {
      success: false,
      identifier,
      code: 'error',
      message: error instanceof Error ? error.message : 'Unknown development test publishing error.',
    };
  } finally {
    await releaseOwnedRedisLock(lockKey, identifier, deps.redisClient);
  }
};

export const publishDevelopmentTestPost = async (
  subredditName: string | undefined
): Promise<DevelopmentTestPublishResult> => {
  const { reddit, redis } = await import('@devvit/web/server');
  return publishDevelopmentTestPostWithDeps(
    {
      redditClient: reddit,
      redisClient: redis,
      now: () => new Date(),
    },
    subredditName
  );
};
