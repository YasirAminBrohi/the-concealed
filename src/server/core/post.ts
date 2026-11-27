import {
  CASE_LIBRARY,
  getTodayPakistanDate,
  getScheduledCaseIdForDate,
} from '../services/caseLibrary.ts';
import {
  setCaseIdForPost,
  getCaseIdForPost,
  getDailyPostId,
  setDailyPostId,
  acquirePublishLock,
  releasePublishLock,
  type RedisLike,
} from '../services/redisStore.ts';

export type PublishResult = {
  success: boolean;
  postId?: string;
  caseId?: string;
  date: string;
  message: string;
  code?:
    | 'published'
    | 'already-published'
    | 'locked'
    | 'no-case-scheduled'
    | 'case-not-found'
    | 'mapping-conflict'
    | 'error';
};

type RedditLike = {
  submitCustomPost: (opts: { title: string }) => Promise<{ id: string }>;
};

export type PublishDeps = {
  redditClient: RedditLike;
  redisClient: RedisLike;
  now: () => Date;
};

const getDefaultDeps = async (): Promise<PublishDeps> => {
  const { reddit, redis } = await import('@devvit/web/server');
  return {
    redditClient: reddit as unknown as RedditLike,
    redisClient: redis as unknown as RedisLike,
    now: () => new Date(),
  };
};

export const resolveDailyCaseId = (
  dateStr: string,
  targetCaseId?: string
): { caseId?: string; error?: string; code?: PublishResult['code'] } => {
  if (targetCaseId) {
    const caseData = CASE_LIBRARY[targetCaseId];
    if (!caseData) {
      return {
        error: `Case not found: ${targetCaseId}`,
        code: 'case-not-found',
      };
    }
    return { caseId: targetCaseId };
  }

  const scheduledId = getScheduledCaseIdForDate(dateStr);
  if (!scheduledId) {
    return {
      error: `No case is scheduled for ${dateStr}. Daily publishing cannot continue until a new case is scheduled and validated.`,
      code: 'no-case-scheduled',
    };
  }

  return { caseId: scheduledId };
};

export const publishDailyPostWithDeps = async (
  deps: PublishDeps,
  targetCaseId?: string,
  targetDate?: string
): Promise<PublishResult> => {
  const dateStr = targetDate ?? getTodayPakistanDate(deps.now());
  const resolved = resolveDailyCaseId(dateStr, targetCaseId);
  if (!resolved.caseId) {
    return {
      success: false,
      date: dateStr,
      message: resolved.error ?? `No valid case found for date ${dateStr}.`,
      code: resolved.code ?? 'no-case-scheduled',
    };
  }

  const caseId = resolved.caseId;
  const caseData = CASE_LIBRARY[caseId];
  if (!caseData) {
    return {
      success: false,
      date: dateStr,
      message: `Case not found: ${caseId}`,
      code: 'case-not-found',
    };
  }

  if (!targetCaseId) {
    const existingPostId = await getDailyPostId(dateStr, deps.redisClient);
    if (existingPostId) {
      const mappedCase = await getCaseIdForPost(existingPostId, deps.redisClient);
      if (mappedCase && mappedCase !== caseId) {
        return {
          success: false,
          postId: existingPostId,
          caseId: mappedCase,
          date: dateStr,
          message: `Daily post ${existingPostId} is already mapped to ${mappedCase}, not ${caseId}. Mapping was not overwritten.`,
          code: 'mapping-conflict',
        };
      }
      if (!mappedCase) {
        const mappingResult = await setCaseIdForPost(existingPostId, caseId, deps.redisClient);
        if (mappingResult === 'error' || mappingResult === 'exists-different') {
          return {
            success: false,
            postId: existingPostId,
            date: dateStr,
            message: `Could not safely restore the missing case mapping for daily post ${existingPostId}.`,
            code: 'mapping-conflict',
          };
        }
      }
      return {
        success: true,
        postId: existingPostId,
        caseId: mappedCase ?? caseId,
        date: dateStr,
        message: `Daily case for ${dateStr} already published (Post ID: ${existingPostId}).`,
        code: 'already-published',
      };
    }

    const lockAcquired = await acquirePublishLock(dateStr, deps.redisClient);
    if (!lockAcquired) {
      const afterLockPostId = await getDailyPostId(dateStr, deps.redisClient);
      if (afterLockPostId) {
        const mappedCase = await getCaseIdForPost(afterLockPostId, deps.redisClient);
        if (mappedCase && mappedCase !== caseId) {
          return {
            success: false,
            postId: afterLockPostId,
            caseId: mappedCase,
            date: dateStr,
            message: `Daily post ${afterLockPostId} is already mapped to ${mappedCase}, not ${caseId}. Mapping was not overwritten.`,
            code: 'mapping-conflict',
          };
        }
        if (!mappedCase) {
          const mappingResult = await setCaseIdForPost(afterLockPostId, caseId, deps.redisClient);
          if (mappingResult === 'error' || mappingResult === 'exists-different') {
            return {
              success: false,
              postId: afterLockPostId,
              date: dateStr,
              message: `Could not safely restore the missing case mapping for daily post ${afterLockPostId}.`,
              code: 'mapping-conflict',
            };
          }
        }
        return {
          success: true,
          postId: afterLockPostId,
          caseId: mappedCase ?? caseId,
          date: dateStr,
          message: `Daily case for ${dateStr} already published (Post ID: ${afterLockPostId}).`,
          code: 'already-published',
        };
      }
      return {
        success: false,
        date: dateStr,
        message: `Daily publish for ${dateStr} is already in progress.`,
        code: 'locked',
      };
    }

    try {
      const existingAfterLock = await getDailyPostId(dateStr, deps.redisClient);
      if (existingAfterLock) {
        const mappedCase = await getCaseIdForPost(existingAfterLock, deps.redisClient);
        if (mappedCase && mappedCase !== caseId) {
          return {
            success: false,
            postId: existingAfterLock,
            caseId: mappedCase,
            date: dateStr,
            message: `Daily post ${existingAfterLock} is already mapped to ${mappedCase}, not ${caseId}. Mapping was not overwritten.`,
            code: 'mapping-conflict',
          };
        }
        if (!mappedCase) {
          const mappingResult = await setCaseIdForPost(existingAfterLock, caseId, deps.redisClient);
          if (mappingResult === 'error' || mappingResult === 'exists-different') {
            return {
              success: false,
              postId: existingAfterLock,
              date: dateStr,
              message: `Could not safely restore the missing case mapping for daily post ${existingAfterLock}.`,
              code: 'mapping-conflict',
            };
          }
        }
        return {
          success: true,
          postId: existingAfterLock,
          caseId: mappedCase ?? caseId,
          date: dateStr,
          message: `Daily case for ${dateStr} already published (Post ID: ${existingAfterLock}).`,
          code: 'already-published',
        };
      }

      const title = `THE UNSEEN: ${caseData.caseNumber} â€” ${caseData.title} [Daily Detective Mystery]`;
      const post = await deps.redditClient.submitCustomPost({ title });

      const mappingResult = await setCaseIdForPost(post.id, caseId, deps.redisClient);
      if (mappingResult !== 'set' && mappingResult !== 'exists-same') {
        console.error(
          `[THE UNSEEN] Post ${post.id} already mapped to a different case; refusing to overwrite.`
        );
        return {
          success: false,
          postId: post.id,
          caseId,
          date: dateStr,
          message: `Post ${post.id} already mapped to a different case. Mapping was not overwritten.`,
          code: 'mapping-conflict',
        };
      }

      await setDailyPostId(dateStr, post.id, deps.redisClient);

      console.log(`[THE UNSEEN] Published daily case ${caseData.caseNumber} as post ${post.id}`);
      return {
        success: true,
        postId: post.id,
        caseId,
        date: dateStr,
        message: `Successfully published ${caseData.caseNumber} (Post ID: ${post.id})`,
        code: 'published',
      };
    } catch (error) {
      console.error('[THE UNSEEN] Error publishing daily custom post:', error);
      return {
        success: false,
        date: dateStr,
        caseId,
        message: error instanceof Error ? error.message : 'Unknown error publishing post',
        code: 'error',
      };
    } finally {
      await releasePublishLock(dateStr, deps.redisClient);
    }
  }

  try {
    const title = `THE UNSEEN: ${caseData.caseNumber} â€” ${caseData.title} [Daily Detective Mystery]`;
    const post = await deps.redditClient.submitCustomPost({ title });

    const mappingResult = await setCaseIdForPost(post.id, caseId, deps.redisClient);
    if (mappingResult !== 'set' && mappingResult !== 'exists-same') {
      return {
        success: false,
        postId: post.id,
        caseId,
        date: dateStr,
        message: `Post ${post.id} already mapped to a different case. Mapping was not overwritten.`,
        code: 'mapping-conflict',
      };
    }

    console.log(`[THE UNSEEN] Published manual case ${caseData.caseNumber} as post ${post.id}`);
    return {
      success: true,
      postId: post.id,
      caseId,
      date: dateStr,
      message: `Successfully published ${caseData.caseNumber} (Post ID: ${post.id})`,
      code: 'published',
    };
  } catch (error) {
    console.error('[THE UNSEEN] Error publishing manual custom post:', error);
    return {
      success: false,
      date: dateStr,
      caseId,
      message: error instanceof Error ? error.message : 'Unknown error publishing post',
      code: 'error',
    };
  }
};

export const publishDailyPost = async (
  targetCaseId?: string,
  targetDate?: string
): Promise<PublishResult> => {
  const deps = await getDefaultDeps();
  return publishDailyPostWithDeps(deps, targetCaseId, targetDate);
};

/**
 * Creates an explicitly selected, non-daily preview post. Callers must enforce
 * development-only access; this intentionally does not claim a daily date.
 */
export const publishDevelopmentPreviewPost = async (targetCaseId: string) => {
  return await publishDailyPost(targetCaseId);
};
