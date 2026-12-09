import type { Context, Handler } from 'hono';
import type {
  AnswerRubric,
  DeduceRequest,
  DeduceResponse,
  EvaluationResult,
  PlayerProgress,
  PlayerStats,
} from '../../shared/types';
import { CASE_LIBRARY } from '../services/caseLibrary.ts';
import {
  EVALUATION_UNAVAILABLE_MESSAGE,
  EvaluationUnavailableError,
} from '../services/evaluator.ts';

type DeduceHandlerDeps = {
  getCurrentUsername: () => Promise<string | undefined>;
  getPlayerProgress: (userId: string, caseId: string) => Promise<PlayerProgress>;
  getPlayerStats: (userId: string) => Promise<PlayerStats>;
  evaluateDeduction: (
    deduction: string,
    rubric: AnswerRubric,
    discoveredClues: string[]
  ) => Promise<EvaluationResult>;
  getTodayPakistanDate: () => string;
  recordFinalDeduction: (
    userId: string,
    username: string,
    caseId: string,
    deduction: string,
    evaluation: EvaluationResult,
    dateStr: string
  ) => Promise<{ success: boolean; progress: PlayerProgress; stats: PlayerStats }>;
};

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const createDeduceHandler = (deps: DeduceHandlerDeps): Handler => {
  return async (c: Context) => {
    let userId = 'anon_investigator';
    let username = 'Detective';
    try {
      const currentUsername = await deps.getCurrentUsername();
      if (currentUsername) {
        username = currentUsername;
        userId = `u_${currentUsername.toLowerCase()}`;
      }
    } catch {
      // Keep the existing anonymous submission behavior when Reddit identity is unavailable.
    }

    try {
      const body: DeduceRequest = await c.req.json();
      const { caseId, deduction } = body;

      if (!caseId || !deduction || deduction.trim().length === 0) {
        return c.json<ErrorResponse>(
          { status: 'error', message: 'Valid caseId and deduction text are required' },
          400
        );
      }

      const currentProgress = await deps.getPlayerProgress(userId, caseId);
      if (currentProgress.isSubmitted && currentProgress.evaluation) {
        const stats = await deps.getPlayerStats(userId);
        const alreadyResponse: DeduceResponse = {
          success: true,
          evaluation: currentProgress.evaluation,
          playerStats: stats,
          alreadySubmitted: true,
        };
        return c.json(alreadyResponse);
      }

      const caseData = CASE_LIBRARY[caseId];
      if (!caseData) {
        return c.json<ErrorResponse>(
          { status: 'error', message: `Unknown case ID: ${caseId}` },
          400
        );
      }

      const discoveredClueTexts = currentProgress.discoveredEvidence.map(
        (evidence) => evidence.evidenceText
      );
      const evaluation = await deps.evaluateDeduction(
        deduction,
        caseData.rubric,
        discoveredClueTexts
      );

      const dateStr = deps.getTodayPakistanDate();
      const recordResult = await deps.recordFinalDeduction(
        userId,
        username,
        caseId,
        deduction,
        evaluation,
        dateStr
      );

      const response: DeduceResponse = {
        success: true,
        evaluation,
        playerStats: recordResult.stats,
      };
      return c.json(response);
    } catch (error) {
      if (error instanceof EvaluationUnavailableError) {
        return c.json<ErrorResponse>(
          { status: 'error', message: EVALUATION_UNAVAILABLE_MESSAGE },
          503
        );
      }
      console.error('Error processing deduction.');
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Failed to evaluate deduction' },
        500
      );
    }
  };
};
