import {
  CASE_LIBRARY,
  REQUIRED_PRODUCTION_CASE_IDS,
  getTodayPakistanDate,
  getScheduledCaseIdForDate,
  validateProductionCaseLibrary,
} from '../services/caseLibrary.ts';
import {
  setCaseIdForPost,
  RedisKeys,
  setDailyPostId,
  acquireProductionSequenceLock,
  acquirePublishLock,
  releaseProductionSequenceLock,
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
    | 'no-eligible-case'
    | 'insufficient-cases'
    | 'invalid-case-library'
    | 'history-reconciliation-required'
    | 'case-not-found'
    | 'mapping-conflict'
    | 'in-progress'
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

export type ProductionRecoveryLogEntry = {
  action: 'attach-existing-post' | 'release-confirmed-not-created';
  actionId: string;
  actor: string;
  at: string;
  postId?: string;
  reason?: string;
};

export type ProductionPendingPublish = {
  date: string;
  caseId: string;
  postId?: string;
  status: 'pending' | 'completed' | 'released';
  reservationStatus: 'reserved' | 'post-id-known' | 'completed' | 'released';
  recoveryStatus: 'none' | 'attached-existing-post' | 'released-confirmed-not-created';
  lastError?: string;
  recoveryLog: ProductionRecoveryLogEntry[];
};

export const PRODUCTION_SEQUENCE_START = '__start__';
export type ProductionCursor = { caseId: string; date: string };

const isValidCalendarDate = (dateStr: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
};

export const getFirstScheduledDate = (): string | undefined =>
  REQUIRED_PRODUCTION_CASE_IDS.map((caseId) => CASE_LIBRARY[caseId]?.scheduledDate)
    .filter((date): date is string => Boolean(date))
    .sort()[0];

export const resolveNextProductionCaseId = (
  lastCaseId?: string
): { caseId?: string; error?: string; code?: PublishResult['code'] } => {
  const validation = validateProductionCaseLibrary();
  if (!validation.valid) {
    return {
      error: [
        'Production requires exactly case-001 through case-010, each eligible and keyed by its matching ID.',
        validation.missingCaseIds.length
          ? `Missing: ${validation.missingCaseIds.join(', ')}.`
          : '',
        validation.unexpectedCaseIds.length
          ? `Unexpected: ${validation.unexpectedCaseIds.join(', ')}.`
          : '',
        validation.invalidCaseIds.length
          ? `Invalid or ineligible: ${validation.invalidCaseIds.join(', ')}.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      code: 'invalid-case-library',
    };
  }
  if (!lastCaseId) return { caseId: REQUIRED_PRODUCTION_CASE_IDS[0] };
  const previousOrderIndex = REQUIRED_PRODUCTION_CASE_IDS.indexOf(
    lastCaseId as (typeof REQUIRED_PRODUCTION_CASE_IDS)[number]
  );
  if (previousOrderIndex < 0) {
    return {
      error: `The last production case ${lastCaseId} is not present in the case library; sequence recovery is required.`,
      code: 'history-reconciliation-required',
    };
  }
  return {
    caseId:
      REQUIRED_PRODUCTION_CASE_IDS[
        (previousOrderIndex + 1) % REQUIRED_PRODUCTION_CASE_IDS.length
      ],
  };
};

export const parseProductionPendingPublish = (
  value: string
): ProductionPendingPublish | undefined => {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'date' in parsed &&
      typeof parsed.date === 'string' &&
      isValidCalendarDate(parsed.date) &&
      'caseId' in parsed &&
      typeof parsed.caseId === 'string' &&
      CASE_LIBRARY[parsed.caseId] &&
      (!('postId' in parsed) || typeof parsed.postId === 'string')
    ) {
      const parsedPostId =
        'postId' in parsed && typeof parsed.postId === 'string'
          ? parsed.postId
          : undefined;
      const status =
        'status' in parsed &&
        (parsed.status === 'completed' || parsed.status === 'released')
          ? parsed.status
          : 'pending';
      const reservationStatus =
        'reservationStatus' in parsed &&
        (parsed.reservationStatus === 'post-id-known' ||
          parsed.reservationStatus === 'completed' ||
          parsed.reservationStatus === 'released')
          ? parsed.reservationStatus
          : parsedPostId
            ? 'post-id-known'
            : 'reserved';
      const recoveryStatus =
        'recoveryStatus' in parsed &&
        (parsed.recoveryStatus === 'attached-existing-post' ||
          parsed.recoveryStatus === 'released-confirmed-not-created')
          ? parsed.recoveryStatus
          : 'none';
      return {
        date: parsed.date,
        caseId: parsed.caseId,
        status,
        reservationStatus,
        recoveryStatus,
        recoveryLog:
          'recoveryLog' in parsed && Array.isArray(parsed.recoveryLog)
            ? parsed.recoveryLog.filter(
                (entry): entry is ProductionRecoveryLogEntry =>
                  typeof entry === 'object' &&
                  entry !== null &&
                  'action' in entry &&
                  (entry.action === 'attach-existing-post' ||
                    entry.action === 'release-confirmed-not-created') &&
                  'actionId' in entry &&
                  typeof entry.actionId === 'string' &&
                  'actor' in entry &&
                  typeof entry.actor === 'string' &&
                  'at' in entry &&
                  typeof entry.at === 'string'
              )
            : [],
        ...('lastError' in parsed && typeof parsed.lastError === 'string'
          ? { lastError: parsed.lastError }
          : {}),
        ...(parsedPostId ? { postId: parsedPostId } : {}),
      };
    }
  } catch {
    return undefined;
  }
  return undefined;
};

export const readVerifiedProductionCursor = async (
  redisClient: RedisLike
): Promise<{ cursor?: ProductionCursor; error?: string }> => {
  const rawCursor = await redisClient.get(RedisKeys.productionDailyCursor());
  const cursorVerified = await redisClient.get(
    RedisKeys.productionDailyCursorVerified()
  );
  if (cursorVerified !== 'verified' || !rawCursor) {
    return {
      error:
        'Production sequence history has not been reconciled. Run the read-only history report and explicitly apply a verified cursor migration before publishing.',
    };
  }
  let cursor: ProductionCursor;
  try {
    const parsed: unknown = JSON.parse(rawCursor);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('caseId' in parsed) ||
      typeof parsed.caseId !== 'string' ||
      !('date' in parsed) ||
      typeof parsed.date !== 'string'
    ) {
      throw new Error('Invalid production cursor shape.');
    }
    cursor = { caseId: parsed.caseId, date: parsed.date };
  } catch {
    return {
      error: 'The production cursor is unreadable; publishing is blocked for manual reconciliation.',
    };
  }
  if (cursor.caseId === PRODUCTION_SEQUENCE_START) {
    if (cursor.date !== '') {
      return { error: 'The production start cursor has an unexpected date.' };
    }
    return { cursor };
  }
  if (
    !REQUIRED_PRODUCTION_CASE_IDS.includes(
      cursor.caseId as (typeof REQUIRED_PRODUCTION_CASE_IDS)[number]
    )
  ) {
    return {
      error: `The production cursor contains unknown case ${cursor.caseId}; publishing is blocked for manual reconciliation.`,
    };
  }
  if (!isValidCalendarDate(cursor.date)) {
    return {
      error:
        'The verified production cursor has no valid last-published date; publishing is blocked for manual reconciliation.',
    };
  }
  return { cursor };
};

const getLastPublishedProductionCase = async (
  deps: PublishDeps
): Promise<{ caseId?: string; error?: string }> => {
  const result = await readVerifiedProductionCursor(deps.redisClient);
  if (result.error) return { error: result.error };
  if (result.cursor?.caseId === PRODUCTION_SEQUENCE_START) return {};
  return { caseId: result.cursor?.caseId };
};

const inProgressResult = (
  date: string,
  message: string
): PublishResult => ({
  success: false,
  date,
  code: 'in-progress',
  message,
});

const failedProductionResult = async (
  deps: Pick<PublishDeps, 'redisClient'>,
  pending: ProductionPendingPublish,
  message: string,
  code: PublishResult['code']
): Promise<PublishResult> => {
  const failed = { ...pending, lastError: message };
  try {
    await deps.redisClient.set(
      RedisKeys.productionDailyPending(),
      JSON.stringify(failed)
    );
    await deps.redisClient.set(
      RedisKeys.productionDailyRun(pending.date),
      JSON.stringify(failed)
    );
  } catch (error) {
    console.error(
      `[THE UNSEEN] Could not persist the last error for production date ${pending.date}:`,
      error
    );
  }
  return {
    success: false,
    postId: pending.postId,
    caseId: pending.caseId,
    date: pending.date,
    message,
    code,
  };
};

export const finishProductionPublish = async (
  deps: Pick<PublishDeps, 'redisClient'>,
  pending: ProductionPendingPublish
): Promise<PublishResult> => {
  if (!pending.postId) {
    return inProgressResult(
      pending.date,
      `Production publishing for ${pending.date} has an unresolved reservation. No retry was submitted to prevent a duplicate; reconcile the pending run before continuing.`
    );
  }

  const dailyKey = RedisKeys.dailyPost(pending.date);
  const existingPostId = await deps.redisClient.get(dailyKey);
  if (existingPostId && existingPostId !== pending.postId) {
    return await failedProductionResult(
      deps,
      pending,
      `Production date ${pending.date} is already assigned to ${existingPostId}; the pending post was not substituted.`,
      'mapping-conflict'
    );
  }

  const cursorResult = await readVerifiedProductionCursor(deps.redisClient);
  if (cursorResult.error || !cursorResult.cursor) {
    return await failedProductionResult(
      deps,
      pending,
      cursorResult.error ?? 'The verified production cursor is unavailable.',
      'history-reconciliation-required'
    );
  }
  const alreadyAdvanced =
    cursorResult.cursor.caseId === pending.caseId &&
    cursorResult.cursor.date === pending.date;
  const previousCaseId =
    cursorResult.cursor.caseId === PRODUCTION_SEQUENCE_START
      ? undefined
      : cursorResult.cursor.caseId;
  const expectedCase = resolveNextProductionCaseId(previousCaseId);
  if (!alreadyAdvanced && expectedCase.caseId !== pending.caseId) {
    return await failedProductionResult(
      deps,
      pending,
      `Pending case ${pending.caseId} is not the next case after ${previousCaseId ?? 'the verified sequence start'}; the cursor was not advanced.`,
      'mapping-conflict'
    );
  }

  const mappingResult = await setCaseIdForPost(
    pending.postId,
    pending.caseId,
    deps.redisClient
  );
  if (mappingResult !== 'set' && mappingResult !== 'exists-same') {
    return await failedProductionResult(
      deps,
      pending,
      `Post ${pending.postId} could not be mapped safely; its production reservation remains for recovery.`,
      'mapping-conflict'
    );
  }

  if (!existingPostId) {
    await setDailyPostId(pending.date, pending.postId, deps.redisClient);
  }
  if (!alreadyAdvanced) {
    const cursor = JSON.stringify({ caseId: pending.caseId, date: pending.date });
    await deps.redisClient.set(RedisKeys.productionDailyCursor(), cursor);
    await deps.redisClient.set(RedisKeys.productionDailyLastCase(), pending.caseId);
    await deps.redisClient.set(RedisKeys.productionDailyLastDate(), pending.date);
  }
  const completed: ProductionPendingPublish = {
    ...pending,
    status: 'completed',
    reservationStatus: 'completed',
    lastError: undefined,
  };
  await deps.redisClient.set(
    RedisKeys.productionDailyRun(pending.date),
    JSON.stringify(completed)
  );
  await deps.redisClient.set(
    RedisKeys.productionDailyPending(),
    JSON.stringify(completed)
  );

  return {
    success: true,
    postId: pending.postId,
    caseId: pending.caseId,
    date: pending.date,
    message: `Successfully published ${CASE_LIBRARY[pending.caseId]!.caseNumber} (Post ID: ${pending.postId})`,
    code: 'published',
  };
};

const getExistingProductionPost = async (
  deps: PublishDeps,
  dateStr: string
): Promise<PublishResult | undefined> => {
  const postId = await deps.redisClient.get(RedisKeys.dailyPost(dateStr));
  if (!postId) return undefined;

  const caseId = await deps.redisClient.get(RedisKeys.postToCase(postId));
  if (!caseId || !CASE_LIBRARY[caseId]) {
    return {
      success: false,
      postId,
      date: dateStr,
      message: `Daily production post ${postId} for ${dateStr} has no verified post-to-case mapping. Historical mappings were not inferred or changed.`,
      code: 'mapping-conflict',
    };
  }

  const cursorResult = await readVerifiedProductionCursor(deps.redisClient);
  if (cursorResult.error || !cursorResult.cursor) {
    return {
      success: false,
      postId,
      caseId,
      date: dateStr,
      message: cursorResult.error ?? 'The verified production cursor is unavailable.',
      code: 'history-reconciliation-required',
    };
  }
  if (cursorResult.cursor.caseId === PRODUCTION_SEQUENCE_START) {
    return {
      success: false,
      postId,
      caseId,
      date: dateStr,
      message: `Daily production post ${postId} exists despite a verified empty sequence cursor; reconcile the historical state before publishing.`,
      code: 'history-reconciliation-required',
    };
  }
  if (
    cursorResult.cursor.date === dateStr &&
    cursorResult.cursor.caseId !== caseId
  ) {
    return {
      success: false,
      postId,
      caseId,
      date: dateStr,
      message: `Daily production post ${postId} conflicts with the saved sequence for ${dateStr}; the mapping was not changed.`,
      code: 'mapping-conflict',
    };
  } else if (dateStr > cursorResult.cursor.date) {
    return {
      success: false,
      postId,
      caseId,
      date: dateStr,
      message: `Daily production post ${postId} is newer than the verified cursor and requires history reconciliation; the cursor was not changed.`,
      code: 'history-reconciliation-required',
    };
  }

  return {
    success: true,
    postId,
    caseId,
    date: dateStr,
    message: `Daily case for ${dateStr} already published (Post ID: ${postId}).`,
    code: 'already-published',
  };
};

const publishProductionDailyPost = async (
  deps: PublishDeps,
  dateStr: string
): Promise<PublishResult> => {
  if (!isValidCalendarDate(dateStr)) {
    return {
      success: false,
      date: dateStr,
      message: `Invalid Pakistan calendar date: ${dateStr}.`,
      code: 'no-case-scheduled',
    };
  }

  const firstScheduledDate = getFirstScheduledDate();
  if (!firstScheduledDate || dateStr < firstScheduledDate) {
    return {
      success: false,
      date: dateStr,
      message: `No production case is scheduled for ${dateStr}; publishing cannot continue.`,
      code: 'no-case-scheduled',
    };
  }

  const sequenceLockToken = await acquireProductionSequenceLock(deps.redisClient);
  if (!sequenceLockToken) {
    return inProgressResult(
      dateStr,
      'Another production sequence operation is in progress.'
    );
  }

  const publishLockToken = await acquirePublishLock(dateStr, deps.redisClient);
  if (!publishLockToken) {
    await releaseProductionSequenceLock(sequenceLockToken, deps.redisClient);
    return inProgressResult(
      dateStr,
      `Daily production publishing for ${dateStr} is already in progress.`
    );
  }

  try {
    const pendingKey = RedisKeys.productionDailyPending();
    const existingPending = await deps.redisClient.get(pendingKey);
    if (existingPending) {
      const pending = parseProductionPendingPublish(existingPending);
      if (!pending) {
        return inProgressResult(
          dateStr,
          'A production publish reservation is unreadable; publishing was stopped for manual reconciliation.'
        );
      }

      if (pending.status === 'pending') {
        if (!pending.postId) {
          return inProgressResult(
            pending.date,
            `Production publishing for ${pending.date} has an unresolved reservation. No retry was submitted; inspect and reconcile it before continuing.`
          );
        }
        const recovered = await finishProductionPublish(deps, pending);
        if (!recovered.success) return recovered;
        if (pending.date === dateStr) {
          return { ...recovered, code: 'already-published' };
        }
      } else if (pending.date === dateStr && pending.status === 'released') {
        return inProgressResult(
          dateStr,
          'This date has a moderator-released reservation. It will not be published again on the same Pakistan date.'
        );
      } else if (pending.date === dateStr && pending.status === 'completed') {
        const completedPost = await getExistingProductionPost(deps, dateStr);
        if (completedPost) return completedPost;
      }
    }

    const existingAfterRecovery = await getExistingProductionPost(deps, dateStr);
    if (existingAfterRecovery) return existingAfterRecovery;

    const lastPublished = await getLastPublishedProductionCase(deps);
    if (lastPublished.error) {
      return {
        success: false,
        date: dateStr,
        message: lastPublished.error,
        code: 'history-reconciliation-required',
      };
    }

    const resolved = resolveNextProductionCaseId(lastPublished.caseId);
    if (!resolved.caseId) {
      return {
        success: false,
        date: dateStr,
        message: resolved.error ?? `No eligible production case is available for ${dateStr}.`,
        code: resolved.code ?? 'no-eligible-case',
      };
    }

    const caseData = CASE_LIBRARY[resolved.caseId];
    if (!caseData) {
      return {
        success: false,
        date: dateStr,
        message: `Production case ${resolved.caseId} is missing from the case library.`,
        code: 'case-not-found',
      };
    }

    const pending: ProductionPendingPublish = {
      date: dateStr,
      caseId: resolved.caseId,
      status: 'pending',
      reservationStatus: 'reserved',
      recoveryStatus: 'none',
      recoveryLog: [],
    };
    const existingRun = await deps.redisClient.get(
      RedisKeys.productionDailyRun(dateStr)
    );
    if (existingRun) {
      return inProgressResult(
        dateStr,
        'A production run record already exists for this date; it was not overwritten or resubmitted.'
      );
    }

    await deps.redisClient.set(pendingKey, JSON.stringify(pending));
    const reservation = await deps.redisClient.set(
      RedisKeys.productionDailyRun(dateStr),
      JSON.stringify(pending),
      { nx: true }
    );
    if (!reservation) {
      return inProgressResult(
        dateStr,
        'A production run record already exists for this date; no Reddit post was submitted.'
      );
    }

    const post = await deps.redditClient.submitCustomPost({
      title: `THE UNSEEN: ${caseData.caseNumber} \u2014 ${caseData.title} [Daily Detective Mystery]`,
    });
    const submittedPending = {
      ...pending,
      postId: post.id,
      reservationStatus: 'post-id-known' as const,
    };
    await deps.redisClient.set(pendingKey, JSON.stringify(submittedPending));
    await deps.redisClient.set(
      RedisKeys.productionDailyRun(dateStr),
      JSON.stringify(submittedPending)
    );
    return await finishProductionPublish(deps, submittedPending);
  } catch (error) {
    console.error('[THE UNSEEN] Error publishing daily custom post:', error);
    const message = error instanceof Error ? error.message : 'Unknown error publishing post';
    try {
      const currentPending = await deps.redisClient.get(
        RedisKeys.productionDailyPending()
      );
      const parsedPending = currentPending
        ? parseProductionPendingPublish(currentPending)
        : undefined;
      if (parsedPending?.date === dateStr && parsedPending.status === 'pending') {
        const failedPending = { ...parsedPending, lastError: message };
        await deps.redisClient.set(
          RedisKeys.productionDailyPending(),
          JSON.stringify(failedPending)
        );
        await deps.redisClient.set(
          RedisKeys.productionDailyRun(dateStr),
          JSON.stringify(failedPending)
        );
      }
    } catch (stateError) {
      console.error(
        `[THE UNSEEN] Could not persist the last error for production date ${dateStr}:`,
        stateError
      );
    }
    return {
      success: false,
      date: dateStr,
      message,
      code: 'error',
    };
  } finally {
    await releasePublishLock(dateStr, publishLockToken, deps.redisClient);
    await releaseProductionSequenceLock(sequenceLockToken, deps.redisClient);
  }
};

export const publishDailyPostWithDeps = async (
  deps: PublishDeps,
  targetCaseId?: string,
  targetDate?: string
): Promise<PublishResult> => {
  const dateStr = targetDate ?? getTodayPakistanDate(deps.now());
  if (!targetCaseId) {
    return publishProductionDailyPost(deps, dateStr);
  }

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

  try {
    const title = `THE UNSEEN: ${caseData.caseNumber} \u2014 ${caseData.title} [Daily Detective Mystery]`;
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
