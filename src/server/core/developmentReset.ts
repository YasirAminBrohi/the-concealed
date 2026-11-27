import { isT3, type T3 } from '@devvit/shared-types/tid.js';
import { CASE_LIBRARY, ORDERED_CASE_IDS } from '../services/caseLibrary.ts';
import { RedisKeys, type RedisLike } from '../services/redisStore.ts';
import {
  DEVELOPMENT_TEST_RUN_RETENTION_MS,
  DEVELOPMENT_TEST_SLOT_MS,
  getDevelopmentTestIdentifier,
} from './developmentTestPublishing.ts';

export const DEVELOPMENT_RESET_SUBREDDIT = 'the_concealed_123_dev';

const DEV_TEST_RESET_LOCK_TTL_MS = 30 * 60 * 1000;
const REDDIT_POST_PAGE_SIZE = 100;
const MAX_REDDIT_POSTS_TO_SCAN = 5000;
const REDIS_MGET_BATCH_SIZE = 250;
const REDIS_DELETE_BATCH_SIZE = 100;
const MAX_ROTATION_CYCLES_TO_SCAN = 10_000;

type ResetPost = {
  id: T3;
  subredditName: string;
  authorName: string;
  title: string;
  permalink: string;
  createdAt: Date;
  delete: () => Promise<void>;
};

export type DevelopmentResetRedditLike = {
  getNewPosts: (options: {
    subredditName: string;
    limit: number;
    pageSize: number;
    after?: string;
  }) => { all: () => Promise<ResetPost[]> };
  getPostById: (postId: T3) => Promise<ResetPost>;
};

export type DevelopmentResetRedisLike = RedisLike & {
  mGet: (keys: string[]) => Promise<Array<string | null | undefined>>;
};

export type DevelopmentResetDeps = {
  redditClient: DevelopmentResetRedditLike;
  redisClient: DevelopmentResetRedisLike;
  now: () => Date;
};

export type DevelopmentResetPostSummary = {
  id: T3;
  title: string;
  permalink: string;
  createdAt: string;
};

export type DevelopmentResetPreview = {
  subredditName: string;
  complete: boolean;
  lockBusy: boolean;
  posts: DevelopmentResetPostSummary[];
  protectedDailyPosts: DevelopmentResetPostSummary[];
  redisKeys: string[];
  redisKeyPatterns: string[];
  protectedRedisKeyPatterns: string[];
  warning?: string;
};

export type DevelopmentResetResult = {
  success: boolean;
  message: string;
  deletedPostIds: T3[];
  deletedRedisKeys: string[];
};

const isResetSubreddit = (subredditName: string | undefined): boolean =>
  subredditName?.toLowerCase() === DEVELOPMENT_RESET_SUBREDDIT;

const appCreatedGamePost = (post: ResetPost, appSlug: string): boolean =>
  post.subredditName.toLowerCase() === DEVELOPMENT_RESET_SUBREDDIT &&
  post.authorName.toLowerCase() === appSlug.toLowerCase() &&
  post.title.startsWith('THE UNSEEN:');

const parseRunPostId = (value: string): T3 | undefined => {
  try {
    const record: unknown = JSON.parse(value);
    if (
      typeof record === 'object' &&
      record !== null &&
      'postId' in record &&
      typeof record.postId === 'string' &&
      isT3(record.postId)
    ) {
      return record.postId;
    }
  } catch {
    // Pending and no-case markers do not contain a post ID.
  }
  return undefined;
};

const getDevelopmentResetPatterns = (): string[] => [
  'development_test_post_case:{postId} (for listed app posts and retained run-record post IDs)',
  `development_test_run:${DEVELOPMENT_RESET_SUBREDDIT}-{10-minute-UTC-slot} (90-day retention window)`,
  `development_test_lock:${DEVELOPMENT_RESET_SUBREDDIT} (temporary reset lock; an existing lock blocks reset)`,
  `development_test_cycle:${DEVELOPMENT_RESET_SUBREDDIT}`,
  `development_test_last_case:${DEVELOPMENT_RESET_SUBREDDIT}`,
  `development_test_used:${DEVELOPMENT_RESET_SUBREDDIT}:{cycle}:{caseId} (cycle 0 through current cycle)`,
  `post_case:{postId} (only for non-daily app preview posts in this development subreddit)`,
];

const getProtectedRedisPatterns = (): string[] => [
  'daily:{date}',
  'daily_post:{date}',
  'publish_lock:{date}',
  'post_case:{officialDailyPostId}',
  'player:{userId}:{caseId}',
  'player_stats:{userId}',
  'leaderboard:{date}',
  'leaderboard:all_time',
  'case_stats:{caseId}',
  'object_stat:{caseId}:{objectId}',
  'AI_API_KEY and other app settings',
];

const getSubredditPosts = async (
  redditClient: DevelopmentResetRedditLike
): Promise<{ posts: ResetPost[]; complete: boolean }> => {
  const posts: ResetPost[] = [];
  let after: string | undefined;

  while (posts.length < MAX_REDDIT_POSTS_TO_SCAN) {
    const remaining = MAX_REDDIT_POSTS_TO_SCAN - posts.length;
    const pageLimit = Math.min(REDDIT_POST_PAGE_SIZE, remaining);
    const page = await redditClient
      .getNewPosts({
        subredditName: DEVELOPMENT_RESET_SUBREDDIT,
        limit: pageLimit,
        pageSize: pageLimit,
        ...(after ? { after } : {}),
      })
      .all();

    posts.push(...page);
    if (page.length < pageLimit) {
      return { posts, complete: true };
    }

    const lastPostId = page[page.length - 1]?.id;
    if (!lastPostId || lastPostId === after) {
      throw new Error('Reddit post listing did not advance; reset preview stopped safely.');
    }
    after = lastPostId;
  }

  return { posts, complete: false };
};

const getExistingKeys = async (
  redisClient: DevelopmentResetRedisLike,
  candidates: string[]
): Promise<string[]> => {
  const existing: string[] = [];
  for (let start = 0; start < candidates.length; start += REDIS_MGET_BATCH_SIZE) {
    const batch = candidates.slice(start, start + REDIS_MGET_BATCH_SIZE);
    const values = await redisClient.mGet(batch);
    if (values.length !== batch.length) {
      throw new Error('Redis returned an incomplete key inventory; reset preview stopped safely.');
    }
    values.forEach((value, index) => {
      if (value !== null && value !== undefined) {
        const key = batch[index];
        if (key) existing.push(key);
      }
    });
  }
  return existing;
};

const getRunKeyInventory = async (
  deps: DevelopmentResetDeps
): Promise<{ keys: string[]; postIds: T3[] }> => {
  const now = deps.now().getTime();
  const latestSlot = Math.floor(now / DEVELOPMENT_TEST_SLOT_MS) * DEVELOPMENT_TEST_SLOT_MS;
  const firstSlot =
    Math.floor(
      (now - DEVELOPMENT_TEST_RUN_RETENTION_MS) / DEVELOPMENT_TEST_SLOT_MS
    ) * DEVELOPMENT_TEST_SLOT_MS;
  const candidates: string[] = [];
  for (let slot = firstSlot; slot <= latestSlot; slot += DEVELOPMENT_TEST_SLOT_MS) {
    const identifier = getDevelopmentTestIdentifier(
      DEVELOPMENT_RESET_SUBREDDIT,
      new Date(slot)
    );
    candidates.push(RedisKeys.developmentTestRun(identifier));
  }

  const keys: string[] = [];
  const postIds: T3[] = [];
  for (let start = 0; start < candidates.length; start += REDIS_MGET_BATCH_SIZE) {
    const batch = candidates.slice(start, start + REDIS_MGET_BATCH_SIZE);
    const values = await deps.redisClient.mGet(batch);
    if (values.length !== batch.length) {
      throw new Error('Redis returned an incomplete idempotency inventory; reset preview stopped safely.');
    }
    values.forEach((value, index) => {
      if (value === null || value === undefined) return;
      const key = batch[index];
      if (key) keys.push(key);
      const postId = parseRunPostId(value);
      if (postId) postIds.push(postId);
    });
  }

  return { keys, postIds: [...new Set(postIds)] };
};

const getRotationKeyInventory = async (
  redisClient: DevelopmentResetRedisLike
): Promise<{ keys: string[]; cycle: number }> => {
  const cycleKey = RedisKeys.developmentTestCycle(DEVELOPMENT_RESET_SUBREDDIT);
  const rawCycle = await redisClient.get(cycleKey);
  const cycle = rawCycle === undefined ? 0 : Number(rawCycle);
  if (
    !Number.isSafeInteger(cycle) ||
    cycle < 0 ||
    cycle > MAX_ROTATION_CYCLES_TO_SCAN
  ) {
    throw new Error('Development rotation state is invalid or too large to reset safely.');
  }

  const candidates: string[] = [];
  for (let currentCycle = 0; currentCycle <= cycle; currentCycle += 1) {
    for (const caseId of ORDERED_CASE_IDS) {
      candidates.push(
        RedisKeys.developmentTestCaseUsed(
          DEVELOPMENT_RESET_SUBREDDIT,
          currentCycle,
          caseId
        )
      );
    }
  }
  const existing = await getExistingKeys(redisClient, candidates);
  const singletonKeys = [
    cycleKey,
    RedisKeys.developmentTestLastCase(DEVELOPMENT_RESET_SUBREDDIT),
  ];
  const existingSingletons = await getExistingKeys(redisClient, singletonKeys);
  return { keys: [...existing, ...existingSingletons], cycle };
};

const postSummary = (post: ResetPost): DevelopmentResetPostSummary => ({
  id: post.id,
  title: post.title,
  permalink: post.permalink,
  createdAt: post.createdAt.toISOString(),
});

export const getDevelopmentResetPreview = async (
  deps: DevelopmentResetDeps,
  subredditName: string | undefined,
  appSlug: string,
  lockToken?: string
): Promise<DevelopmentResetPreview> => {
  if (!isResetSubreddit(subredditName)) {
    throw new Error(`Reset is restricted to r/${DEVELOPMENT_RESET_SUBREDDIT}.`);
  }
  if (!appSlug.trim()) {
    throw new Error('The app account identity is unavailable; reset preview stopped safely.');
  }

  const subredditPosts = await getSubredditPosts(deps.redditClient);
  const officialPostIds = new Set<string>();
  const dailyDates = [...new Set(Object.values(CASE_LIBRARY).map((caseData) => caseData.scheduledDate))];
  for (const date of dailyDates) {
    const postId = await deps.redisClient.get(RedisKeys.dailyPost(date));
    if (postId) officialPostIds.add(postId);
  }

  const ownedPosts = subredditPosts.posts
    .filter((post) => appCreatedGamePost(post, appSlug))
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  const protectedDailyPosts = ownedPosts
    .filter((post) => officialPostIds.has(post.id))
    .map(postSummary);
  const posts = ownedPosts
    .filter((post) => !officialPostIds.has(post.id))
    .map(postSummary);

  const runInventory = await getRunKeyInventory(deps);
  const rotationInventory = await getRotationKeyInventory(deps.redisClient);
  const resetPostIds = [...new Set([...posts.map((post) => post.id), ...runInventory.postIds])];
  const perPostMappingKeys: string[] = [];
  for (const postId of resetPostIds) {
    const developmentKey = RedisKeys.developmentTestPostToCase(postId);
    const legacyKey = RedisKeys.postToCase(postId);
    const existing = await getExistingKeys(deps.redisClient, [developmentKey, legacyKey]);
    perPostMappingKeys.push(...existing);
  }

  const lockKey = RedisKeys.developmentTestLock(DEVELOPMENT_RESET_SUBREDDIT);
  const activeLock = await deps.redisClient.get(lockKey);
  const redisKeys = [
    ...new Set([
      ...runInventory.keys,
      ...rotationInventory.keys,
      ...perPostMappingKeys,
    ]),
  ].sort();

  return {
    subredditName: DEVELOPMENT_RESET_SUBREDDIT,
    complete: subredditPosts.complete,
    lockBusy: Boolean(activeLock && activeLock !== lockToken),
    posts,
    protectedDailyPosts,
    redisKeys,
    redisKeyPatterns: getDevelopmentResetPatterns(),
    protectedRedisKeyPatterns: getProtectedRedisPatterns(),
    ...(!subredditPosts.complete
      ? {
          warning: `More than ${MAX_REDDIT_POSTS_TO_SCAN} posts were found in the subreddit listing. No reset is allowed until a complete inventory can be produced.`,
        }
      : {}),
  };
};

const arraysMatch = (left: string[], right: string[]): boolean =>
  left.length === right.length && left.every((value, index) => value === right[index]);

export const executeDevelopmentReset = async (
  deps: DevelopmentResetDeps,
  subredditName: string | undefined,
  appSlug: string,
  expectedPostIds: string[],
  expectedRedisKeys: string[],
  confirmation: string
): Promise<DevelopmentResetResult> => {
  if (!isResetSubreddit(subredditName)) {
    throw new Error(`Reset is restricted to r/${DEVELOPMENT_RESET_SUBREDDIT}.`);
  }
  if (confirmation !== `RESET ${DEVELOPMENT_RESET_SUBREDDIT}`) {
    throw new Error(`Type RESET ${DEVELOPMENT_RESET_SUBREDDIT} to confirm this operation.`);
  }

  const lockKey = RedisKeys.developmentTestLock(DEVELOPMENT_RESET_SUBREDDIT);
  const lockToken = `reset-${deps.now().getTime()}`;
  const lockAcquired = await deps.redisClient.set(lockKey, lockToken, {
    nx: true,
    expiration: new Date(deps.now().getTime() + DEV_TEST_RESET_LOCK_TTL_MS),
  });
  if (!lockAcquired) {
    throw new Error('A development publishing run is active. No reset was performed; retry after it completes.');
  }

  const deletedPostIds: T3[] = [];
  const deletedRedisKeys: string[] = [];
  try {
    const currentPreview = await getDevelopmentResetPreview(
      deps,
      subredditName,
      appSlug,
      lockToken
    );
    const currentPostIds = currentPreview.posts.map((post) => post.id);
    if (
      !currentPreview.complete ||
      currentPreview.lockBusy ||
      !arraysMatch(expectedPostIds, currentPostIds) ||
      !arraysMatch(expectedRedisKeys, currentPreview.redisKeys)
    ) {
      throw new Error('The subreddit inventory changed or is incomplete. Refresh the preview; no reset was performed.');
    }

    const protectedDailyPostIds = new Set(
      currentPreview.protectedDailyPosts.map((post) => post.id)
    );
    for (const summary of currentPreview.posts) {
      const post = await deps.redditClient.getPostById(summary.id);
      if (
        !appCreatedGamePost(post, appSlug) ||
        protectedDailyPostIds.has(post.id)
      ) {
        throw new Error(
          `Post ${summary.id} no longer matches the safe deletion criteria. Reset stopped.`
        );
      }
      await post.delete();
      deletedPostIds.push(post.id);
    }

    for (
      let start = 0;
      start < currentPreview.redisKeys.length;
      start += REDIS_DELETE_BATCH_SIZE
    ) {
      const batch = currentPreview.redisKeys.slice(
        start,
        start + REDIS_DELETE_BATCH_SIZE
      );
      await deps.redisClient.del(...batch);
      deletedRedisKeys.push(...batch);
    }

    console.log(
      `[THE UNSEEN DEV RESET] Reset r/${DEVELOPMENT_RESET_SUBREDDIT}: deleted posts [${deletedPostIds.join(', ')}] and ${deletedRedisKeys.length} development Redis keys.`
    );
    return {
      success: true,
      message: `Deleted ${deletedPostIds.length} app-authored THE UNSEEN post(s) and reset ${deletedRedisKeys.length} development Redis key(s) in r/${DEVELOPMENT_RESET_SUBREDDIT}.`,
      deletedPostIds,
      deletedRedisKeys,
    };
  } catch (error) {
    console.error('[THE UNSEEN DEV RESET] Reset did not complete:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Development reset failed.',
      deletedPostIds,
      deletedRedisKeys,
    };
  } finally {
    if (await deps.redisClient.get(lockKey) === lockToken) {
      await deps.redisClient.del(lockKey);
    }
  }
};
