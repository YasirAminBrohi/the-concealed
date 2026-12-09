import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Hono } from 'hono';
import type { PlayerProgress, PlayerStats } from '../../shared/types.ts';
import { createDeduceHandler } from '../routes/deduce.ts';
import {
  EVALUATION_UNAVAILABLE_MESSAGE,
  EvaluationUnavailableError,
} from '../services/evaluator.ts';

void describe('deduction submission route', () => {
  void test('returns a controlled unavailable response without recording the answer', async () => {
    let recordCalls = 0;
    const progress: PlayerProgress = {
      caseId: 'case-001',
      inspectedObjectIds: [],
      discoveredEvidence: [],
      remainingInspections: 3,
      isSubmitted: false,
    };
    const stats: PlayerStats = {
      totalPlayed: 0,
      casesSolved: 0,
      averageScore: 0,
      bestScore: 0,
      currentStreak: 0,
      longestStreak: 0,
    };
    const app = new Hono();

    app.post(
      '/api/deduce',
      createDeduceHandler({
        getCurrentUsername: async () => 'test-detective',
        getPlayerProgress: async () => progress,
        getPlayerStats: async () => stats,
        evaluateDeduction: async () => {
          throw new EvaluationUnavailableError('timeout');
        },
        getTodayPakistanDate: () => '2026-12-09',
        recordFinalDeduction: async () => {
          recordCalls += 1;
          return { success: true, progress, stats };
        },
      })
    );

    const response = await app.request('/api/deduce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caseId: 'case-001',
        deduction: 'A sufficiently detailed answer for the test.',
      }),
    });
    const body = (await response.json()) as {
      status: string;
      message: string;
    };

    assert.equal(response.status, 503);
    assert.deepEqual(body, {
      status: 'error',
      message: EVALUATION_UNAVAILABLE_MESSAGE,
    });
    assert.equal(recordCalls, 0);
    assert.equal(progress.isSubmitted, false);
  });
});
