import { isT3, type T3 } from '@devvit/shared-types/tid.js';
import {
  CASE_LIBRARY,
  REQUIRED_PRODUCTION_CASE_IDS,
  getTodayPakistanDate,
} from '../services/caseLibrary.ts';
import {
  acquireProductionSequenceLock,
  RedisKeys,
  releaseProductionSequenceLock,
  type RedisLike,
} from '../services/redisStore.ts';
import {
  finishProductionPublish,
  parseProductionPendingPublish,
  PRODUCTION_SEQUENCE_START,
  readVerifiedProductionCursor,
  resolveNextProductionCaseId,
  type ProductionPendingPublish,
  type ProductionRecoveryLogEntry,
} from './post.ts';
import { PRODUCTION_PUBLISHING_SUBREDDIT } from './publishingPolicy.ts';

type RecoveryPost = {
  id: T3;
  subredditName: string;
  authorName: string;
  title: string;
  createdAt: Date;
};

export type ProductionRecoveryRedditClient = {
  getPostById: (postId: T3) => Promise<RecoveryPost>;
};

export type ProductionRecoveryDeps = {
  redisClient: RedisLike;
  redditClient: ProductionRecoveryRedditClient;
  appSlug: string | undefined;
  actor: string;
  authorized: boolean;
  now: () => Date;
};

export type ProductionRecoveryResult = {
  success: boolean;
  message: string;
  pending?: ProductionPendingPublish;
};

const readPending = async (
  redisClient: RedisLike
): Promise<{ pending?: ProductionPendingPublish; error?: string }> => {
  const raw = await redisClient.get(RedisKeys.productionDailyPending());
  if (!raw) return {};
  const pending = parseProductionPendingPublish(raw);
  return pending
    ? { pending }
    : { error: 'The production pending reservation is unreadable; no recovery change was made.' };
};

const appendRecoveryLog = (
  pending: ProductionPendingPublish,
  entry: ProductionRecoveryLogEntry
): ProductionPendingPublish => ({
  ...pending,
  recoveryLog: [...pending.recoveryLog, entry],
});

const writePendingState = async (
  redisClient: RedisLike,
  pending: ProductionPendingPublish
): Promise<void> => {
  const serialized = JSON.stringify(pending);
  await redisClient.set(RedisKeys.productionDailyPending(), serialized);
  await redisClient.set(RedisKeys.productionDailyRun(pending.date), serialized);
};

const verifySequencePosition = async (
  redisClient: RedisLike,
  pending: ProductionPendingPublish
): Promise<string | undefined> => {
  const result = await readVerifiedProductionCursor(redisClient);
  if (result.error || !result.cursor) {
    return result.error ?? 'Production history must be verified before a pending case can be reconciled.';
  }
  if (
    result.cursor.caseId === pending.caseId &&
    result.cursor.date === pending.date
  ) {
    return undefined;
  }
  const previousCaseId =
    result.cursor.caseId === PRODUCTION_SEQUENCE_START
      ? undefined
      : result.cursor.caseId;
  if (
    previousCaseId &&
    !REQUIRED_PRODUCTION_CASE_IDS.includes(
      previousCaseId as (typeof REQUIRED_PRODUCTION_CASE_IDS)[number]
    )
  ) {
    return `The production cursor contains unknown case ${previousCaseId}.`;
  }
  const expected = resolveNextProductionCaseId(previousCaseId);
  if (expected.caseId !== pending.caseId) {
    return `Pending case ${pending.caseId} is not the next case after ${previousCaseId ?? 'the verified sequence start'}.`;
  }
  return undefined;
};

const getExpectedPostTitle = (caseId: string): string | undefined => {
  const caseData = CASE_LIBRARY[caseId];
  if (!caseData) return undefined;
  return `THE UNSEEN: ${caseData.caseNumber} — ${caseData.title} [Daily Detective Mystery]`;
};

export const inspectPendingProductionRun = async (
  redisClient: RedisLike
): Promise<ProductionRecoveryResult> => {
  const result = await readPending(redisClient);
  if (result.error) {
    return { success: false, message: result.error };
  }
  if (!result.pending) {
    return { success: true, message: 'No production run is currently reserved.' };
  }
  return {
    success: true,
    message: 'Production reservation inspected without changing Redis state.',
    pending: result.pending,
  };
};

export const attachExistingProductionPost = async (
  deps: ProductionRecoveryDeps,
  input: { postId: string; actionId: string }
): Promise<ProductionRecoveryResult> => {
  if (!deps.authorized) {
    return { success: false, message: 'Moderator access is required.' };
  }
  if (!deps.actor.trim()) {
    return { success: false, message: 'A verified moderator identity is required.' };
  }
  if (!deps.appSlug) {
    return { success: false, message: 'The Devvit app identity is unavailable.' };
  }
  if (!isT3(input.postId) || !input.actionId.trim()) {
    return { success: false, message: 'A valid Reddit post ID and action ID are required.' };
  }

  const lockToken = await acquireProductionSequenceLock(deps.redisClient);
  if (!lockToken) {
    return { success: false, message: 'Another production sequence operation is in progress.' };
  }
  try {
    const stored = await readPending(deps.redisClient);
    if (stored.error) return { success: false, message: stored.error };
    const pending = stored.pending;
    if (!pending) return { success: false, message: 'There is no pending production reservation.' };
    if (pending.status === 'released') {
      return { success: false, message: 'This reservation was released and cannot be attached.' };
    }
    if (pending.postId && pending.postId !== input.postId) {
      return {
        success: false,
        message: `The pending reservation already records post ${pending.postId}; it was not overwritten.`,
        pending,
      };
    }
    if (pending.status === 'completed') {
      return pending.postId === input.postId
        ? { success: true, message: 'This post is already attached and completed.', pending }
        : { success: false, message: 'The completed reservation references a different post.' };
    }

    const sequenceError = await verifySequencePosition(deps.redisClient, pending);
    if (sequenceError) return { success: false, message: sequenceError, pending };

    const post = await deps.redditClient.getPostById(input.postId as T3);
    const metadataMatches =
      post.id === input.postId &&
      post.subredditName.toLowerCase() === PRODUCTION_PUBLISHING_SUBREDDIT &&
      post.authorName.toLowerCase() === deps.appSlug.toLowerCase() &&
      post.title === getExpectedPostTitle(pending.caseId) &&
      getTodayPakistanDate(post.createdAt) === pending.date;
    if (!metadataMatches) {
      return {
        success: false,
        message:
          'The supplied post could not be verified as the intended app-authored production post for this date and case.',
        pending,
      };
    }

    const priorAction = pending.recoveryLog.find(
      (entry) => entry.actionId === input.actionId
    );
    if (
      priorAction &&
      (priorAction.action !== 'attach-existing-post' ||
        priorAction.postId !== input.postId)
    ) {
      return {
        success: false,
        message: 'The recovery action ID was already used for a different operation.',
        pending,
      };
    }
    const attached: ProductionPendingPublish = priorAction
      ? pending
      : appendRecoveryLog(
          {
            ...pending,
            postId: input.postId,
            reservationStatus: 'post-id-known',
            recoveryStatus: 'attached-existing-post',
          },
          {
            action: 'attach-existing-post',
            actionId: input.actionId,
            actor: deps.actor,
            at: deps.now().toISOString(),
            postId: input.postId,
          }
        );

    if (!priorAction) {
      await writePendingState(deps.redisClient, attached);
    }
    console.info(
      `[THE UNSEEN PRODUCTION RECOVERY] ${deps.actor} attached verified post ${input.postId} to ${pending.date}/${pending.caseId} (action ${input.actionId}).`
    );

    let result;
    try {
      result = await finishProductionPublish(
        { redisClient: deps.redisClient },
        attached
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not finalize the attached post.';
      const failed = { ...attached, lastError: message };
      await writePendingState(deps.redisClient, failed);
      return { success: false, message, pending: failed };
    }
    if (!result.success) {
      const failed = { ...attached, lastError: result.message };
      await writePendingState(deps.redisClient, failed);
      return { success: false, message: result.message, pending: failed };
    }

    const completedRaw = await deps.redisClient.get(
      RedisKeys.productionDailyPending()
    );
    const completed = completedRaw
      ? parseProductionPendingPublish(completedRaw)
      : undefined;
    return {
      success: true,
      message: 'Verified existing post attached; production mappings and cursor reconciled.',
      ...(completed ? { pending: completed } : {}),
    };
  } finally {
    await releaseProductionSequenceLock(lockToken, deps.redisClient);
  }
};

export const releasePendingProductionReservation = async (
  deps: ProductionRecoveryDeps,
  input: {
    actionId: string;
    confirmedNotCreated: boolean;
    reason: string;
  }
): Promise<ProductionRecoveryResult> => {
  if (!deps.authorized) {
    return { success: false, message: 'Moderator access is required.' };
  }
  if (!deps.actor.trim()) {
    return { success: false, message: 'A verified moderator identity is required.' };
  }
  if (
    !input.actionId.trim() ||
    input.confirmedNotCreated !== true ||
    !input.reason.trim()
  ) {
    return {
      success: false,
      message:
        'Release requires an action ID, a non-created confirmation, and a written verification reason.',
    };
  }

  const lockToken = await acquireProductionSequenceLock(deps.redisClient);
  if (!lockToken) {
    return { success: false, message: 'Another production sequence operation is in progress.' };
  }
  try {
    const stored = await readPending(deps.redisClient);
    if (stored.error) return { success: false, message: stored.error };
    const pending = stored.pending;
    if (!pending) return { success: false, message: 'There is no pending production reservation.' };

    const previousAction = pending.recoveryLog.find(
      (entry) => entry.actionId === input.actionId
    );
    if (previousAction) {
      if (previousAction.action !== 'release-confirmed-not-created') {
        return {
          success: false,
          message: 'The recovery action ID was already used for a different operation.',
          pending,
        };
      }
      await writePendingState(deps.redisClient, pending);
      return {
        success: true,
        message: 'This release action was already applied.',
        pending,
      };
    }
    if (pending.status === 'released') {
      return { success: false, message: 'This reservation was already released by a different action.', pending };
    }
    if (pending.status === 'completed' || pending.postId) {
      return {
        success: false,
        message:
          'A known Reddit post cannot be released. Attach and reconcile it, or inspect the post directly.',
        pending,
      };
    }

    const released: ProductionPendingPublish = appendRecoveryLog(
      {
        ...pending,
        status: 'released',
        reservationStatus: 'released',
        recoveryStatus: 'released-confirmed-not-created',
      },
      {
        action: 'release-confirmed-not-created',
        actionId: input.actionId,
        actor: deps.actor,
        at: deps.now().toISOString(),
        reason: input.reason.trim(),
      }
    );
    await writePendingState(deps.redisClient, released);
    console.info(
      `[THE UNSEEN PRODUCTION RECOVERY] ${deps.actor} released ${pending.date}/${pending.caseId} after confirming no post was created (action ${input.actionId}).`
    );
    return {
      success: true,
      message:
        'Reservation released and retained in the audit record. The production cursor was not advanced.',
      pending: released,
    };
  } finally {
    await releaseProductionSequenceLock(lockToken, deps.redisClient);
  }
};
