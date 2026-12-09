import {
  CASE_LIBRARY,
  REQUIRED_PRODUCTION_CASE_IDS,
  getTodayPakistanDate,
  validateProductionCaseLibrary,
} from '../services/caseLibrary.ts';
import { PRODUCTION_PUBLISHING_SUBREDDIT } from './publishingPolicy.ts';
import {
  parseProductionPendingPublish,
  PRODUCTION_SEQUENCE_START,
} from './post.ts';
import {
  acquireProductionSequenceLock,
  RedisKeys,
  releaseProductionSequenceLock,
  type RedisLike,
} from '../services/redisStore.ts';

const REDIS_BATCH_SIZE = 250;
const REDDIT_POST_PAGE_SIZE = 100;
const MAX_REDDIT_POSTS_TO_SCAN = 5000;
const MAX_RECONCILIATION_DAYS = 3650;
export const PRODUCTION_HISTORY_MIGRATION_CONFIRMATION =
  'APPLY PRODUCTION SEQUENCE MIGRATION';

type HistoricalPost = {
  id: string;
  title: string;
  authorName: string;
  subredditName: string;
  createdAt: Date;
};

export type ProductionHistoryRedditClient = {
  getNewPosts: (options: {
    subredditName: string;
    limit: number;
    pageSize: number;
    after?: string;
  }) => { all: () => Promise<HistoricalPost[]> };
};

export type ProductionHistoryRedisClient = RedisLike & {
  mGet: (keys: string[]) => Promise<Array<string | null | undefined>>;
};

export type ProductionReconciliationDeps = {
  redditClient: ProductionHistoryRedditClient;
  redisClient: ProductionHistoryRedisClient;
  appSlug: string | undefined;
  now: () => Date;
};

export type ProductionHistoryIssue = {
  code:
    | 'daily-post-missing-mapping'
    | 'daily-post-not-listed'
    | 'unknown-case-mapping'
    | 'post-metadata-mismatch'
    | 'unindexed-daily-post'
    | 'duplicate-post-id'
    | 'sequence-mismatch'
    | 'orphan-post-mapping'
    | 'invalid-date-range'
    | 'invalid-case-library'
    | 'pending-state-unreadable'
    | 'pending-post-id-unknown'
    | 'pending-outside-range'
    | 'pending-post-not-listed'
    | 'pending-post-metadata-mismatch'
    | 'pending-mapping-mismatch'
    | 'pending-sequence-mismatch'
  date?: string;
  postId?: string;
  message: string;
};

export type ProductionHistoryReport = {
  subredditName: string;
  startDate: string;
  endDate: string;
  scannedDateCount: number;
  redditListingComplete: boolean;
  redisMappingInventoryComplete: false;
  dailyRecords: Array<{
    date: string;
    postId: string;
    caseId?: string;
    verified: boolean;
  }>;
  orphanMappings: Array<{ postId: string; caseId: string; createdAt: string }>;
  pendingReservation?: {
    date: string;
    caseId: string;
    status: string;
    reservationStatus: string;
    postId?: string;
  };
  issues: ProductionHistoryIssue[];
  lastVerifiedProductionCase?: { caseId: string; date: string };
  historyStartCovered: boolean;
  historyThroughToday: boolean;
  manualRedisInventoryRequired: true;
  readyForMigration: boolean;
};

const isValidDate = (date: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

const enumerateDates = (startDate: string, endDate: string): string[] => {
  const dates: string[] = [];
  const day = new Date(`${startDate}T00:00:00.000Z`);
  const last = new Date(`${endDate}T00:00:00.000Z`);
  while (day <= last && dates.length <= MAX_RECONCILIATION_DAYS) {
    dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return dates;
};

const getRedditPosts = async (
  redditClient: ProductionHistoryRedditClient
): Promise<{ posts: HistoricalPost[]; complete: boolean }> => {
  const posts: HistoricalPost[] = [];
  let after: string | undefined;

  while (posts.length < MAX_REDDIT_POSTS_TO_SCAN) {
    const pageLimit = Math.min(
      REDDIT_POST_PAGE_SIZE,
      MAX_REDDIT_POSTS_TO_SCAN - posts.length
    );
    const page = await redditClient
      .getNewPosts({
        subredditName: PRODUCTION_PUBLISHING_SUBREDDIT,
        limit: pageLimit,
        pageSize: pageLimit,
        ...(after ? { after } : {}),
      })
      .all();
    posts.push(...page);
    if (page.length < pageLimit) return { posts, complete: true };

    const lastPostId = page[page.length - 1]?.id;
    if (!lastPostId || lastPostId === after) {
      throw new Error('Production post listing did not advance; reconciliation stopped.');
    }
    after = lastPostId;
  }

  return { posts, complete: false };
};

const getValues = async (
  redisClient: ProductionHistoryRedisClient,
  keys: string[]
): Promise<Map<string, string>> => {
  const valuesByKey = new Map<string, string>();
  for (let start = 0; start < keys.length; start += REDIS_BATCH_SIZE) {
    const batch = keys.slice(start, start + REDIS_BATCH_SIZE);
    const values = await redisClient.mGet(batch);
    if (values.length !== batch.length) {
      throw new Error('Redis returned an incomplete historical inventory; reconciliation stopped.');
    }
    values.forEach((value, index) => {
      const key = batch[index];
      if (key && value !== null && value !== undefined) valuesByKey.set(key, value);
    });
  }
  return valuesByKey;
};

const expectedTitle = (caseId: string): string | undefined => {
  const caseData = CASE_LIBRARY[caseId];
  if (!caseData) return undefined;
  return `THE UNSEEN: ${caseData.caseNumber} — ${caseData.title} [Daily Detective Mystery]`;
};

export const getProductionHistoryReport = async (
  deps: ProductionReconciliationDeps,
  startDate: string,
  endDate: string
): Promise<ProductionHistoryReport> => {
  const issues: ProductionHistoryIssue[] = [];
  const caseLibraryValidation = validateProductionCaseLibrary();
  if (!caseLibraryValidation.valid) {
    issues.push({
      code: 'invalid-case-library',
      message: `The exact production case library is invalid. Missing: ${caseLibraryValidation.missingCaseIds.join(', ') || 'none'}; unexpected: ${caseLibraryValidation.unexpectedCaseIds.join(', ') || 'none'}; ineligible: ${caseLibraryValidation.invalidCaseIds.join(', ') || 'none'}.`,
    });
  }
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const validRange =
    isValidDate(startDate) &&
    isValidDate(endDate) &&
    start <= end &&
    (end.getTime() - start.getTime()) / 86_400_000 < MAX_RECONCILIATION_DAYS;

  if (!validRange) {
    issues.push({
      code: 'invalid-date-range',
      message: `Choose a valid inclusive date range of at most ${MAX_RECONCILIATION_DAYS} days.`,
    });
    return {
      subredditName: PRODUCTION_PUBLISHING_SUBREDDIT,
      startDate,
      endDate,
      scannedDateCount: 0,
      redditListingComplete: false,
      redisMappingInventoryComplete: false,
      dailyRecords: [],
      orphanMappings: [],
      issues,
      historyStartCovered: false,
      historyThroughToday: false,
      manualRedisInventoryRequired: true,
      readyForMigration: false,
    };
  }

  if (!deps.appSlug) {
    throw new Error('The Devvit app identity is unavailable; historical authorship cannot be verified.');
  }

  const dates = enumerateDates(startDate, endDate);
  if (dates.length > MAX_RECONCILIATION_DAYS) {
    throw new Error(`The reconciliation range exceeds ${MAX_RECONCILIATION_DAYS} days.`);
  }

  const [redditListing, dailyValues, rawPending] = await Promise.all([
    getRedditPosts(deps.redditClient),
    getValues(
      deps.redisClient,
      dates.map((date) => RedisKeys.dailyPost(date))
    ),
    deps.redisClient.get(RedisKeys.productionDailyPending()),
  ]);
  const pending = rawPending
    ? parseProductionPendingPublish(rawPending)
    : undefined;
  if (rawPending && !pending) {
    issues.push({
      code: 'pending-state-unreadable',
      message: 'The production pending reservation is unreadable and requires manual reconciliation.',
    });
  }
  const postsById = new Map(redditListing.posts.map((post) => [post.id, post]));
  const dailyRecords: ProductionHistoryReport['dailyRecords'] = [];
  const dailyPostIds = new Set<string>();

  for (const date of dates) {
    const postId = dailyValues.get(RedisKeys.dailyPost(date));
    if (!postId) continue;

    const record = { date, postId, verified: false } as ProductionHistoryReport['dailyRecords'][number];
    dailyRecords.push(record);
    if (dailyPostIds.has(postId)) {
      issues.push({
        code: 'duplicate-post-id',
        date,
        postId,
        message: `The same Reddit post is assigned to more than one daily_post date.`,
      });
    }
    dailyPostIds.add(postId);
  }

  const mappingValues = await getValues(
    deps.redisClient,
    [
      ...dailyRecords.map((record) => RedisKeys.postToCase(record.postId)),
      ...redditListing.posts.map((post) => RedisKeys.postToCase(post.id)),
      ...(pending?.postId ? [RedisKeys.postToCase(pending.postId)] : []),
    ].filter((key, index, all) => all.indexOf(key) === index)
  );
  const pendingPost = pending?.postId
    ? postsById.get(pending.postId)
    : undefined;
  let pendingPostVerified = false;
  if (pending?.status === 'pending') {
    if (pending.date < startDate || pending.date > endDate) {
      issues.push({
        code: 'pending-outside-range',
        date: pending.date,
        postId: pending.postId,
        message: 'The active pending reservation is outside the selected history range.',
      });
    } else if (!pending.postId) {
      issues.push({
        code: 'pending-post-id-unknown',
        date: pending.date,
        message: 'The active reservation has no Reddit post ID; independently reconcile it before migrating the production cursor.',
      });
    } else if (pending.postId) {
      if (!pendingPost) {
        issues.push({
          code: 'pending-post-not-listed',
          date: pending.date,
          postId: pending.postId,
          message: `Pending post ${pending.postId} is not present in the complete Reddit listing.`,
        });
      } else {
        const pendingPostMatches =
          pendingPost.subredditName.toLowerCase() === PRODUCTION_PUBLISHING_SUBREDDIT &&
          pendingPost.authorName.toLowerCase() === deps.appSlug.toLowerCase() &&
          pendingPost.title === expectedTitle(pending.caseId) &&
          getTodayPakistanDate(pendingPost.createdAt) === pending.date;
        if (!pendingPostMatches) {
          issues.push({
            code: 'pending-post-metadata-mismatch',
            date: pending.date,
            postId: pending.postId,
            message: 'The pending Reddit post does not match the app, production subreddit, intended case title, and PKT date.',
          });
        } else {
          pendingPostVerified = true;
          const pendingMapping = mappingValues.get(
            RedisKeys.postToCase(pending.postId)
          );
          if (pendingMapping && pendingMapping !== pending.caseId) {
            issues.push({
              code: 'pending-mapping-mismatch',
              date: pending.date,
              postId: pending.postId,
              message: `Pending post ${pending.postId} is mapped to ${pendingMapping}, not ${pending.caseId}.`,
            });
          }
        }
      }
    }
  }
  for (const record of dailyRecords) {
    const caseId = mappingValues.get(RedisKeys.postToCase(record.postId));
    const post = postsById.get(record.postId);
    if (!caseId) {
      issues.push({
        code: 'daily-post-missing-mapping',
        date: record.date,
        postId: record.postId,
        message: `daily_post:${record.date} has no post_case mapping.`,
      });
      continue;
    }
    record.caseId = caseId;
    if (!REQUIRED_PRODUCTION_CASE_IDS.includes(
      caseId as (typeof REQUIRED_PRODUCTION_CASE_IDS)[number]
    )) {
      issues.push({
        code: 'unknown-case-mapping',
        date: record.date,
        postId: record.postId,
        message: `Post ${record.postId} is mapped to unexpected case ${caseId}.`,
      });
      continue;
    }
    if (!post) {
      issues.push({
        code: 'daily-post-not-listed',
        date: record.date,
        postId: record.postId,
        message: `Post ${record.postId} is not present in the complete Reddit listing and cannot be verified.`,
      });
      continue;
    }
    const expectedPostDate = getTodayPakistanDate(post.createdAt);
    const metadataMatches =
      post.subredditName.toLowerCase() === PRODUCTION_PUBLISHING_SUBREDDIT &&
      post.authorName.toLowerCase() === deps.appSlug.toLowerCase() &&
      post.title === expectedTitle(caseId) &&
      expectedPostDate === record.date;
    if (!metadataMatches) {
      issues.push({
        code: 'post-metadata-mismatch',
        date: record.date,
        postId: record.postId,
        message: `Post ${record.postId} does not match the recorded date, app author, production subreddit, or exact case title.`,
      });
      continue;
    }
    record.verified = true;
  }

  const orphanMappings: ProductionHistoryReport['orphanMappings'] = [];
  for (const post of redditListing.posts) {
    const postDate = getTodayPakistanDate(post.createdAt);
    const isAppDailyPost =
      post.subredditName.toLowerCase() === PRODUCTION_PUBLISHING_SUBREDDIT &&
      post.authorName.toLowerCase() === deps.appSlug.toLowerCase() &&
      post.title.startsWith('THE UNSEEN:') &&
      post.title.endsWith('[Daily Detective Mystery]');
    const isVerifiedPendingPost =
      pendingPostVerified && post.id === pending?.postId;
    if (
      isAppDailyPost &&
      postDate >= startDate &&
      postDate <= endDate &&
      !dailyPostIds.has(post.id) &&
      !isVerifiedPendingPost
    ) {
      issues.push({
        code: 'unindexed-daily-post',
        date: postDate,
        postId: post.id,
        message: `App-authored daily mystery post ${post.id} has no daily_post record for ${postDate}.`,
      });
    }

    const caseId = mappingValues.get(RedisKeys.postToCase(post.id));
    if (!caseId) continue;
    if (
      postDate < startDate ||
      postDate > endDate ||
      dailyPostIds.has(post.id) ||
      (pendingPostVerified &&
        post.id === pending?.postId &&
        caseId === pending.caseId)
    ) {
      continue;
    }
    if (post.subredditName.toLowerCase() !== PRODUCTION_PUBLISHING_SUBREDDIT) {
      continue;
    }
    orphanMappings.push({
      postId: post.id,
      caseId,
      createdAt: post.createdAt.toISOString(),
    });
    issues.push({
      code: 'orphan-post-mapping',
      postId: post.id,
      message: `Production subreddit post ${post.id} has a post_case mapping but no daily_post record in the selected date range.`,
    });
  }

  const orderedRecords = [...dailyRecords].sort((a, b) => a.date.localeCompare(b.date));
  let expectedCaseId: string | undefined = REQUIRED_PRODUCTION_CASE_IDS[0];
  let lastVerifiedProductionCase: ProductionHistoryReport['lastVerifiedProductionCase'];
  for (const record of orderedRecords) {
    if (!record.verified || !record.caseId) break;
    if (record.caseId !== expectedCaseId) {
      issues.push({
        code: 'sequence-mismatch',
        date: record.date,
        postId: record.postId,
        message: `Expected ${expectedCaseId} after the preceding verified daily post, but found ${record.caseId}.`,
      });
      break;
    }
    lastVerifiedProductionCase = { caseId: record.caseId, date: record.date };
    const caseIndex = REQUIRED_PRODUCTION_CASE_IDS.indexOf(
      record.caseId as (typeof REQUIRED_PRODUCTION_CASE_IDS)[number]
    );
    expectedCaseId =
      REQUIRED_PRODUCTION_CASE_IDS[
        (caseIndex + 1) % REQUIRED_PRODUCTION_CASE_IDS.length
      ];
  }
  if (pending?.status === 'pending') {
    const sameDateRecord = orderedRecords.find(
      (record) => record.date === pending.date
    );
    if (sameDateRecord) {
      if (
        sameDateRecord.caseId !== pending.caseId ||
        (pending.postId && sameDateRecord.postId !== pending.postId)
      ) {
        issues.push({
          code: 'pending-sequence-mismatch',
          date: pending.date,
          postId: pending.postId,
          message: 'The pending reservation conflicts with the daily record for its date.',
        });
      }
    } else {
      const lastVerifiedDate = lastVerifiedProductionCase?.date;
      if (
        (lastVerifiedDate && pending.date <= lastVerifiedDate) ||
        pending.caseId !== expectedCaseId
      ) {
        issues.push({
          code: 'pending-sequence-mismatch',
          date: pending.date,
          postId: pending.postId,
          message: `Pending case ${pending.caseId} is not the next case after the verified historical records.`,
        });
      }
    }
  }

  const today = getTodayPakistanDate(deps.now());
  const firstScheduledDate = REQUIRED_PRODUCTION_CASE_IDS.map(
    (caseId) => CASE_LIBRARY[caseId]?.scheduledDate
  )
    .filter((date): date is string => Boolean(date))
    .sort()[0];
  const report: ProductionHistoryReport = {
    subredditName: PRODUCTION_PUBLISHING_SUBREDDIT,
    startDate,
    endDate,
    scannedDateCount: dates.length,
    redditListingComplete: redditListing.complete,
    redisMappingInventoryComplete: false,
    dailyRecords,
    orphanMappings,
    ...(pending
      ? {
          pendingReservation: {
            date: pending.date,
            caseId: pending.caseId,
            status: pending.status,
            reservationStatus: pending.reservationStatus,
            ...(pending.postId ? { postId: pending.postId } : {}),
          },
        }
      : {}),
    issues,
    ...(lastVerifiedProductionCase ? { lastVerifiedProductionCase } : {}),
    historyStartCovered: Boolean(firstScheduledDate && startDate <= firstScheduledDate),
    historyThroughToday: endDate >= today,
    manualRedisInventoryRequired: true,
    readyForMigration:
      issues.length === 0 &&
      redditListing.complete &&
      Boolean(firstScheduledDate && startDate <= firstScheduledDate) &&
      endDate >= today,
  };
  return report;
};

export type ProductionCursorMigrationResult = {
  success: boolean;
  message: string;
  cursor?: { caseId: string; date?: string };
};

export const applyProductionCursorMigration = async (
  deps: Pick<ProductionReconciliationDeps, 'redditClient' | 'redisClient' | 'appSlug' | 'now'>,
  startDate: string,
  endDate: string,
  authorization: {
    confirmation: string;
    verifiedCompleteHistory: boolean;
    verifiedNoUnindexedMappings: boolean;
  }
): Promise<ProductionCursorMigrationResult> => {
  if (
    authorization.confirmation !== PRODUCTION_HISTORY_MIGRATION_CONFIRMATION ||
    !authorization.verifiedCompleteHistory ||
    !authorization.verifiedNoUnindexedMappings
  ) {
    return {
      success: false,
      message:
        'Migration requires the exact confirmation phrase and moderator attestation that the date range is complete and no unindexed post_case mappings were omitted.',
    };
  }

  const lockToken = await acquireProductionSequenceLock(deps.redisClient);
  if (!lockToken) {
    return {
      success: false,
      message: 'Another production sequence operation is in progress; migration was not applied.',
    };
  }
  try {
    const report = await getProductionHistoryReport(deps, startDate, endDate);
    if (!report.readyForMigration) {
      return {
        success: false,
        message:
          'History is not safe to migrate. Resolve every reported issue, complete the Reddit listing, and verify the full historical range and unindexed mappings manually.',
      };
    }

    const targetCaseId =
      report.lastVerifiedProductionCase?.caseId ?? PRODUCTION_SEQUENCE_START;
    const targetDate = report.lastVerifiedProductionCase?.date ?? '';
    const cursorKey = RedisKeys.productionDailyCursor();
    const caseKey = RedisKeys.productionDailyLastCase();
    const dateKey = RedisKeys.productionDailyLastDate();
    const verifiedKey = RedisKeys.productionDailyCursorVerified();
    const targetCursor = JSON.stringify({ caseId: targetCaseId, date: targetDate });
    const [storedCursor, storedCaseId, storedDate, verified] = await Promise.all([
      deps.redisClient.get(cursorKey),
      deps.redisClient.get(caseKey),
      deps.redisClient.get(dateKey),
      deps.redisClient.get(verifiedKey),
    ]);

    if (
      (storedCursor !== undefined && storedCursor !== targetCursor) ||
      (storedCaseId !== undefined && storedCaseId !== targetCaseId) ||
      (storedDate !== undefined && storedDate !== targetDate) ||
      ((storedCaseId === undefined) !== (storedDate === undefined))
    ) {
      return {
        success: false,
        message:
          'Existing production cursor fields are partial or inconsistent with the verified report. No cursor value was overwritten.',
      };
    }
    if (verified === 'verified' && storedCursor !== targetCursor) {
      return {
        success: false,
        message:
          'An already-verified production cursor differs from this report. It was not overwritten; investigate the discrepancy manually.',
      };
    }

    if (storedCursor === undefined) {
      const cursorWrite = await deps.redisClient.set(cursorKey, targetCursor, { nx: true });
      if (!cursorWrite) {
        const concurrentCursor = await deps.redisClient.get(cursorKey);
        if (concurrentCursor !== targetCursor) {
          return {
            success: false,
            message:
              'The production cursor changed during migration. No value was overwritten; rerun the read-only report.',
          };
        }
      }
    }
    if (storedCaseId === undefined) {
      await deps.redisClient.set(caseKey, targetCaseId, { nx: true });
      await deps.redisClient.set(dateKey, targetDate, { nx: true });
    }
    await deps.redisClient.set(verifiedKey, 'verified');

    const [finalCursor, finalCaseId, finalDate, finalVerified] = await Promise.all([
      deps.redisClient.get(cursorKey),
      deps.redisClient.get(caseKey),
      deps.redisClient.get(dateKey),
      deps.redisClient.get(verifiedKey),
    ]);
    if (
      finalCursor !== targetCursor ||
      finalCaseId !== targetCaseId ||
      finalDate !== targetDate ||
      finalVerified !== 'verified'
    ) {
      return {
        success: false,
        message:
          'Cursor verification did not persist consistently. Publishing remains blocked pending manual review.',
      };
    }

    console.info(
      `[THE UNSEEN HISTORY MIGRATION] Verified production cursor to ${targetCaseId}${targetDate ? ` at ${targetDate}` : ' (no historical posts)'}.`
    );
    return {
      success: true,
      message: 'Production sequence cursor migrated from verified historical mappings.',
      cursor: { caseId: targetCaseId, ...(targetDate ? { date: targetDate } : {}) },
    };
  } finally {
    await releaseProductionSequenceLock(lockToken, deps.redisClient);
  }
};
