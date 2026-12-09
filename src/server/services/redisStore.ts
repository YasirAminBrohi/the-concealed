import { randomUUID } from 'node:crypto';
import type {
  PlayerProgress,
  PlayerStats,
  LeaderboardEntry,
  CommunityStats,
  EvaluationResult,
} from '../../shared/types';
import { CASE_LIBRARY } from './caseLibrary.ts';

const DEFAULT_MAX_INSPECTIONS = 3;

type RedisRuntime = {
  get: (key: string) => Promise<string | undefined>;
  set: (
    key: string,
    value: string,
    options?: { nx?: boolean; xx?: boolean; expiration?: Date }
  ) => Promise<string>;
  del: (...keys: string[]) => Promise<void>;
  incrBy: (key: string, value: number) => Promise<number>;
  watch: (key: string) => Promise<RedisTransactionLike>;
};

let _redis: RedisRuntime | null = null;
const getRedis = async (): Promise<RedisRuntime> => {
  if (_redis) return _redis;
  const mod = await import('@devvit/web/server');
  _redis = mod.redis as unknown as RedisRuntime;
  return _redis;
};

export const RedisKeys = {
  activeCaseDate: (date: string) => `daily:${date}`,
  dailyPost: (date: string) => `daily_post:${date}`,
  postToCase: (postId: string) => `post_case:${postId}`,
  productionDailyLastCase: () => 'production_daily_last_case',
  productionDailyLastDate: () => 'production_daily_last_date',
  productionDailyCursor: () => 'production_daily_cursor',
  productionDailyCursorVerified: () => 'production_daily_cursor_verified',
  productionDailyPending: () => 'production_daily_pending',
  productionDailyRun: (date: string) => `production_daily_run:${date}`,
  productionSequenceLock: () => 'production_sequence_lock',
  developmentTestPostToCase: (postId: string) => `development_test_post_case:${postId}`,
  developmentTestRun: (identifier: string) => `development_test_run:${identifier}`,
  developmentTestLock: (subredditName: string) =>
    `development_test_lock:${subredditName.toLowerCase()}`,
  developmentTestCycle: (subredditName: string) =>
    `development_test_cycle:${subredditName.toLowerCase()}`,
  developmentTestLastCase: (subredditName: string) =>
    `development_test_last_case:${subredditName.toLowerCase()}`,
  developmentTestCaseUsed: (subredditName: string, cycle: number, caseId: string) =>
    `development_test_used:${subredditName.toLowerCase()}:${cycle}:${caseId}`,
  playerProgress: (userId: string, caseId: string) => `player:${userId}:${caseId}`,
  playerStats: (userId: string) => `player_stats:${userId}`,
  dailyLeaderboard: (date: string) => `leaderboard:${date}`,
  allTimeLeaderboard: () => `leaderboard:all_time`,
  caseStats: (caseId: string) => `case_stats:${caseId}`,
  publishLock: (date: string) => `publish_lock:${date}`,
};

export type RedisLike = {
  get: (key: string) => Promise<string | undefined>;
  set: (
    key: string,
    value: string,
    options?: { nx?: boolean; xx?: boolean; expiration?: Date }
  ) => Promise<string | undefined>;
  del: (...keys: string[]) => Promise<void>;
  incrBy: (key: string, value: number) => Promise<number>;
  watch?: (key: string) => Promise<RedisTransactionLike>;
};

export type RedisTransactionLike = {
  multi: () => Promise<void>;
  del: (...keys: string[]) => Promise<unknown>;
  exec: () => Promise<unknown>;
  discard: () => Promise<unknown>;
  unwatch: () => Promise<unknown>;
};

export const getCaseIdForPost = async (
  postId: string,
  redisClient?: RedisLike
): Promise<string | null> => {
  try {
    const client = redisClient ?? (await getRedis());
    const mapped = await client.get(RedisKeys.postToCase(postId));
    if (mapped) return mapped;
    const developmentTestMapping = await client.get(
      RedisKeys.developmentTestPostToCase(postId)
    );
    return developmentTestMapping ?? null;
  } catch (err) {
    console.warn(`Could not fetch post_case mapping for ${postId}:`, err);
    return null;
  }
};

export const setDevelopmentTestCaseIdForPost = async (
  postId: string,
  caseId: string,
  redisClient?: RedisLike
): Promise<'set' | 'exists-same' | 'exists-different' | 'error'> => {
  try {
    const client = redisClient ?? (await getRedis());
    const key = RedisKeys.developmentTestPostToCase(postId);
    const existing = await client.get(key);
    if (existing) return existing === caseId ? 'exists-same' : 'exists-different';

    await client.set(key, caseId, { nx: true });
    const after = await client.get(key);
    if (after === caseId) return 'set';
    if (after) return 'exists-different';
    return 'error';
  } catch (err) {
    console.error(`Error saving development test mapping for ${postId}:`, err);
    return 'error';
  }
};

export const setCaseIdForPost = async (
  postId: string,
  caseId: string,
  redisClient?: RedisLike
): Promise<'set' | 'exists-same' | 'exists-different' | 'error'> => {
  try {
    const client = redisClient ?? (await getRedis());
    const key = RedisKeys.postToCase(postId);
    const existing = await client.get(key);
    if (existing) {
      return existing === caseId ? 'exists-same' : 'exists-different';
    }
    const result = await client.set(key, caseId, { nx: true });
    if (result === 'OK' || result) {
      const after = await client.get(key);
      if (after === caseId) return 'set';
      if (after) return after === caseId ? 'exists-same' : 'exists-different';
    }
    const current = await client.get(key);
    if (current === caseId) return 'exists-same';
    if (current) return 'exists-different';
    // Do not fall back to a non-NX write: a concurrent publisher could have
    // established the mapping after the reads above.
    return 'error';
  } catch (err) {
    console.error(`Error saving post_case mapping for ${postId}:`, err);
    return 'error';
  }
};

export const getDailyPostId = async (
  dateStr: string,
  redisClient?: RedisLike
): Promise<string | null> => {
  try {
    const client = redisClient ?? (await getRedis());
    const existingPostId = await client.get(RedisKeys.dailyPost(dateStr));
    return existingPostId ?? null;
  } catch (err) {
    console.error(`Error reading daily post for ${dateStr}:`, err);
    return null;
  }
};

export const setDailyPostId = async (
  dateStr: string,
  postId: string,
  redisClient?: RedisLike
): Promise<void> => {
  const client = redisClient ?? (await getRedis());
  await client.set(RedisKeys.dailyPost(dateStr), postId);
};

export const acquirePublishLock = async (
  dateStr: string,
  redisClient?: RedisLike,
  ttlMs: number = 120_000
): Promise<string | undefined> => {
  try {
    const client = redisClient ?? (await getRedis());
    const token = randomUUID();
    const now = Date.now();
    const result = await client.set(RedisKeys.publishLock(dateStr), token, {
      nx: true,
      expiration: new Date(now + ttlMs),
    });
    return result === 'OK' || !!result ? token : undefined;
  } catch (err) {
    console.warn(`Error acquiring publish lock for ${dateStr}:`, err);
    return undefined;
  }
};

export const releasePublishLock = async (
  dateStr: string,
  ownerToken: string,
  redisClient?: RedisLike
): Promise<void> => {
  await releaseOwnedRedisLock(
    RedisKeys.publishLock(dateStr),
    ownerToken,
    redisClient
  );
};

export const acquireProductionSequenceLock = async (
  redisClient?: RedisLike,
  ttlMs: number = 120_000
): Promise<string | undefined> => {
  try {
    const client = redisClient ?? (await getRedis());
    const token = randomUUID();
    const now = Date.now();
    const result = await client.set(
      RedisKeys.productionSequenceLock(),
      token,
      {
        nx: true,
        expiration: new Date(now + ttlMs),
      }
    );
    return result === 'OK' || !!result ? token : undefined;
  } catch (err) {
    console.warn('Error acquiring production sequence lock:', err);
    return undefined;
  }
};

export const releaseProductionSequenceLock = async (
  ownerToken: string,
  redisClient?: RedisLike
): Promise<void> => {
  await releaseOwnedRedisLock(
    RedisKeys.productionSequenceLock(),
    ownerToken,
    redisClient
  );
};

export const releaseOwnedRedisLock = async (
  key: string,
  ownerToken: string,
  redisClient?: RedisLike
): Promise<boolean> => {
  let transaction: RedisTransactionLike | undefined;
  let transactionStarted = false;
  try {
    const client = redisClient ?? (await getRedis());
    if (!client.watch) {
      console.error(
        `Cannot release lock ${key}: Redis WATCH transactions are unavailable.`
      );
      return false;
    }

    transaction = await client.watch(key);
    if ((await client.get(key)) !== ownerToken) {
      await transaction.unwatch();
      return false;
    }

    await transaction.multi();
    transactionStarted = true;
    await transaction.del(key);
    const result = await transaction.exec();
    transactionStarted = false;
    return Array.isArray(result) && result.length === 1 && result[0] === 1;
  } catch (err) {
    if (transaction) {
      try {
        if (transactionStarted) {
          await transaction.discard();
        } else {
          await transaction.unwatch();
        }
      } catch (cleanupError) {
        console.warn(`Could not clean up lock transaction for ${key}:`, cleanupError);
      }
    }
    console.warn(`Could not safely release owned Redis lock ${key}:`, err);
    return false;
  }
};

export const getPlayerProgress = async (
  userId: string,
  caseId: string
): Promise<PlayerProgress> => {
  try {
    const raw = await (await getRedis()).get(RedisKeys.playerProgress(userId, caseId));
    if (raw) {
      return JSON.parse(raw) as PlayerProgress;
    }
  } catch (err) {
    console.error(`Error reading player progress for ${userId} in ${caseId}:`, err);
  }

  return {
    caseId,
    inspectedObjectIds: [],
    discoveredEvidence: [],
    remainingInspections: DEFAULT_MAX_INSPECTIONS,
    isSubmitted: false,
  };
};

export const recordInspection = async (
  userId: string,
  caseId: string,
  objectId: string
): Promise<{ success: boolean; progress: PlayerProgress; message?: string }> => {
  const current = await getPlayerProgress(userId, caseId);

  // If already inspected, return without consuming an inspection
  if (current.inspectedObjectIds.includes(objectId)) {
    return { success: true, progress: current };
  }

  // Check remaining inspections limit
  if (current.remainingInspections <= 0 || current.inspectedObjectIds.length >= DEFAULT_MAX_INSPECTIONS) {
    return {
      success: false,
      progress: current,
      message: 'Inspection limit reached (maximum 3 inspections).',
    };
  }

  // Find evidence from case library
  const caseData = CASE_LIBRARY[caseId];
  if (!caseData) {
    return {
      success: false,
      progress: current,
      message: `Unknown case ID: ${caseId}`,
    };
  }
  const evidence = caseData.evidenceMap[objectId];

  if (!evidence) {
    return {
      success: false,
      progress: current,
      message: 'Invalid object ID for this case.',
    };
  }

  const updatedProgress: PlayerProgress = {
    ...current,
    inspectedObjectIds: [...current.inspectedObjectIds, objectId],
    discoveredEvidence: [...current.discoveredEvidence, evidence],
    remainingInspections: current.remainingInspections - 1,
  };

  await (await getRedis()).set(
    RedisKeys.playerProgress(userId, caseId),
    JSON.stringify(updatedProgress)
  );

  // Update object inspection counts for community statistics
  try {
    await recordObjectInspectionStat(caseId, objectId);
  } catch (err) {
    console.warn('Error recording object inspection stat:', err);
  }

  return { success: true, progress: updatedProgress };
};

export const recordFinalDeduction = async (
  userId: string,
  username: string,
  caseId: string,
  deduction: string,
  evaluation: EvaluationResult,
  dateStr: string
): Promise<{ success: boolean; progress: PlayerProgress; stats: PlayerStats }> => {
  const current = await getPlayerProgress(userId, caseId);

  if (current.isSubmitted && current.evaluation) {
    const stats = await getPlayerStats(userId);
    return { success: false, progress: current, stats };
  }

  const updatedProgress: PlayerProgress = {
    ...current,
    submittedDeduction: deduction,
    isSubmitted: true,
    evaluation,
    submittedAt: new Date().toISOString(),
  };

  // Save progress
  await (await getRedis()).set(
    RedisKeys.playerProgress(userId, caseId),
    JSON.stringify(updatedProgress)
  );

  // Update player stats and streak
  const stats = await updatePlayerStats(userId, evaluation.score, dateStr);

  // Update daily and all-time leaderboards
  await updateLeaderboard(userId, username, evaluation, dateStr);

  // Update case aggregate statistics
  await recordCaseAggregateResult(caseId, evaluation.score);

  return { success: true, progress: updatedProgress, stats };
};

export const getPlayerStats = async (userId: string): Promise<PlayerStats> => {
  try {
    const raw = await (await getRedis()).get(RedisKeys.playerStats(userId));
    if (raw) {
      return JSON.parse(raw) as PlayerStats;
    }
  } catch (err) {
    console.error(`Error reading player stats for ${userId}:`, err);
  }

  return {
    totalPlayed: 0,
    casesSolved: 0,
    averageScore: 0,
    bestScore: 0,
    currentStreak: 0,
    longestStreak: 0,
  };
};

export const updatePlayerStats = async (
  userId: string,
  score: number,
  todayDateStr: string
): Promise<PlayerStats> => {
  const current = await getPlayerStats(userId);

  const isSolved = score >= 60;
  const newTotalPlayed = current.totalPlayed + 1;
  const newCasesSolved = current.casesSolved + (isSolved ? 1 : 0);
  const newAverageScore = Math.round(
    (current.averageScore * current.totalPlayed + score) / newTotalPlayed
  );
  const newBestScore = Math.max(current.bestScore, score);

  // Streak logic based on calendar days
  let newStreak: number;
  if (current.lastPlayedDate) {
    const lastDate = new Date(current.lastPlayedDate);
    const todayDate = new Date(todayDateStr);
    const diffDays = Math.round(
      (todayDate.getTime() - lastDate.getTime()) / (1000 * 3600 * 24)
    );

    if (diffDays === 1) {
      newStreak = current.currentStreak + 1;
    } else if (diffDays === 0) {
      newStreak = current.currentStreak; // Same day play
    } else {
      newStreak = 1; // Streak broken
    }
  } else {
    newStreak = 1;
  }

  const newLongestStreak = Math.max(current.longestStreak, newStreak);

  const updated: PlayerStats = {
    totalPlayed: newTotalPlayed,
    casesSolved: newCasesSolved,
    averageScore: newAverageScore,
    bestScore: newBestScore,
    currentStreak: newStreak,
    longestStreak: newLongestStreak,
    lastPlayedDate: todayDateStr,
  };

  await (await getRedis()).set(RedisKeys.playerStats(userId), JSON.stringify(updated));
  return updated;
};

export const updateLeaderboard = async (
  _userId: string,
  username: string,
  evalResult: EvaluationResult,
  dateStr: string
): Promise<void> => {
  const entry: LeaderboardEntry = {
    rank: 1,
    username: username || 'Detective',
    score: evalResult.score,
    conclusionScore: evalResult.conclusionScore,
    evidenceScore: evalResult.evidenceScore,
    reasoningScore: evalResult.reasoningScore,
    submittedAt: evalResult.evaluatedAt,
  };

  const updateList = async (key: string) => {
    try {
      const raw = await (await getRedis()).get(key);
      const list: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];

      // Filter out existing entry for this user if already present
      const filtered = list.filter((e) => e.username !== entry.username);
      filtered.push(entry);

      // Sort by score DESC, reasoning DESC, evidence DESC, submittedAt ASC
      filtered.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.reasoningScore !== a.reasoningScore) return b.reasoningScore - a.reasoningScore;
        if (b.evidenceScore !== a.evidenceScore) return b.evidenceScore - a.evidenceScore;
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
      });

      // Assign ranks and limit to top 50
      const ranked = filtered.slice(0, 50).map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));

      await (await getRedis()).set(key, JSON.stringify(ranked));
    } catch (err) {
      console.error(`Error updating leaderboard at ${key}:`, err);
    }
  };

  await Promise.all([
    updateList(RedisKeys.dailyLeaderboard(dateStr)),
    updateList(RedisKeys.allTimeLeaderboard()),
  ]);
};

export const getLeaderboardData = async (
  dateStr: string
): Promise<{ daily: LeaderboardEntry[]; allTime: LeaderboardEntry[]; communityStats: CommunityStats }> => {
  let daily: LeaderboardEntry[] = [];
  let allTime: LeaderboardEntry[] = [];

  try {
    const redisClient = await getRedis();
    const [rawDaily, rawAllTime] = await Promise.all([
      redisClient.get(RedisKeys.dailyLeaderboard(dateStr)),
      redisClient.get(RedisKeys.allTimeLeaderboard()),
    ]);
    if (rawDaily) daily = JSON.parse(rawDaily);
    if (rawAllTime) allTime = JSON.parse(rawAllTime);
  } catch (err) {
    console.error('Error fetching leaderboard data:', err);
  }

  // Calculate community stats from all-time and daily entries
  const totalDetectives = Math.max(daily.length, allTime.length);
  const correctCount = daily.filter((e) => e.score >= 60).length;
  const correctPercentage = daily.length > 0 ? Math.round((correctCount / daily.length) * 100) : 74;
  const averageScore =
    daily.length > 0
      ? Math.round(daily.reduce((sum, e) => sum + e.score, 0) / daily.length)
      : 82;

  const communityStats: CommunityStats = {
    totalDetectives: totalDetectives > 0 ? totalDetectives : 142,
    correctPercentage,
    averageScore,
    mostInspectedObject: 'CCTV Monitor & Luggage',
    recentSubmissionsCount: daily.length,
  };

  return { daily, allTime, communityStats };
};

export const recordObjectInspectionStat = async (
  caseId: string,
  objectId: string
): Promise<void> => {
  const key = `object_stat:${caseId}:${objectId}`;
  await (await getRedis()).incrBy(key, 1);
};

export const recordCaseAggregateResult = async (
  caseId: string,
  score: number
): Promise<void> => {
  const key = RedisKeys.caseStats(caseId);
  try {
    const raw = await (await getRedis()).get(key);
    const stats = raw ? JSON.parse(raw) : { total: 0, sumScore: 0, correct: 0 };
    stats.total += 1;
    stats.sumScore += score;
    if (score >= 60) stats.correct += 1;
    await (await getRedis()).set(key, JSON.stringify(stats));
  } catch (err) {
    console.warn(`Error updating case aggregate stats for ${caseId}:`, err);
  }
};
