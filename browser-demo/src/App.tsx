import React, { useState } from 'react';
import type {
  PublicCaseData,
  PlayerProgress,
  ClueEvidence,
  LeaderboardEntry,
  CommunityStats,
} from './types';
import {
  mockCaseData,
  getEvidenceForObject,
  generateEvaluation,
  mockLeaderboard,
  mockCommunityStats,
} from './mockData';
import { Header } from './components/Header';
import { BriefingView } from './components/BriefingView';
import { SceneView } from './components/SceneView';
import { BoardView } from './components/BoardView';
import { DeduceView } from './components/DeduceView';
import { VerdictView } from './components/VerdictView';
import { LeaderboardView } from './components/LeaderboardView';
import { EvidenceModal } from './components/EvidenceModal';
import { RotateCcw } from 'lucide-react';

export type GameView =
  | 'briefing'
  | 'scene'
  | 'board'
  | 'deduce'
  | 'verdict'
  | 'leaderboard';

export const App: React.FC = () => {
  const [caseData] = useState<PublicCaseData>(mockCaseData);
  const [currentView, setCurrentView] = useState<GameView>('briefing');
  const [selectedClue, setSelectedClue] = useState<ClueEvidence | null>(null);
  const [isDeducing, setIsDeducing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(mockLeaderboard);
  const [communityStats, setCommunityStats] = useState<CommunityStats>(mockCommunityStats);

  const [progress, setProgress] = useState<PlayerProgress>({
    caseId: mockCaseData.id,
    inspectedObjectIds: [],
    discoveredEvidence: [],
    remainingInspections: 3,
    isSubmitted: false,
  });

  // Handle investigating an object in the scene
  const handleInspect = (objectId: string): ClueEvidence | null => {
    // If already inspected, reopen evidence modal
    const existing = progress.discoveredEvidence.find((e) => e.objectId === objectId);
    if (existing) {
      setSelectedClue(existing);
      return existing;
    }

    // Check remaining limit
    if (progress.remainingInspections <= 0) {
      setError('Inspection limit reached (3/3). Consult your Evidence Board or submit your deduction.');
      return null;
    }

    const evidence = getEvidenceForObject(objectId);
    if (!evidence) return null;

    setProgress((prev) => ({
      ...prev,
      inspectedObjectIds: [...prev.inspectedObjectIds, objectId],
      discoveredEvidence: [...prev.discoveredEvidence, evidence],
      remainingInspections: prev.remainingInspections - 1,
    }));

    setSelectedClue(evidence);
    setError(null);
    return evidence;
  };

  // Handle submitting deduction
  const handleSubmitDeduction = async (theory: string): Promise<boolean> => {
    setIsDeducing(true);
    setError(null);

    // Simulate forensic evaluation delay
    await new Promise((resolve) => setTimeout(resolve, 800));

    const evaluation = generateEvaluation(theory);

    setProgress((prev) => ({
      ...prev,
      isSubmitted: true,
      submittedDeduction: theory,
      evaluation,
      submittedAt: evaluation.evaluatedAt,
    }));

    // Add player score to leaderboard
    const playerEntry: LeaderboardEntry = {
      rank: 1,
      username: 'You (Detective)',
      score: evaluation.score,
      conclusionScore: evaluation.conclusionScore,
      evidenceScore: evaluation.evidenceScore,
      reasoningScore: evaluation.reasoningScore,
      submittedAt: evaluation.evaluatedAt,
    };

    setLeaderboard((prev) => {
      const updated = [...prev, playerEntry]
        .sort((a, b) => b.score - a.score)
        .map((entry, index) => ({
          ...entry,
          rank: index + 1,
        }));
      return updated;
    });

    // Update community stats
    setCommunityStats((prev) => {
      const total = prev.totalDetectives + 1;
      const isCorrect = evaluation.verdict === 'correct' || evaluation.verdict === 'mostly_correct';
      const prevCorrectCount = Math.round((prev.totalDetectives * prev.correctPercentage) / 100);
      const newCorrectCount = isCorrect ? prevCorrectCount + 1 : prevCorrectCount;
      const prevTotalScore = prev.totalDetectives * prev.averageScore;
      return {
        ...prev,
        totalDetectives: total,
        correctPercentage: Math.round((newCorrectCount / total) * 100),
        averageScore: Math.round((prevTotalScore + evaluation.score) / total),
        recentSubmissionsCount: prev.recentSubmissionsCount + 1,
      };
    });

    setIsDeducing(false);
    setCurrentView('verdict');
    return true;
  };

  // Reset investigation for demo testing
  const handleResetInvestigation = () => {
    setProgress({
      caseId: mockCaseData.id,
      inspectedObjectIds: [],
      discoveredEvidence: [],
      remainingInspections: 3,
      isSubmitted: false,
    });
    setSelectedClue(null);
    setError(null);
    setCurrentView('briefing');
  };

  return (
    <div className="min-h-screen bg-[#101114] text-[#F2EFE8] flex flex-col font-sans selection:bg-[#D5A45B] selection:text-[#101114]">
      {/* Standalone Demo Notice Banner */}
      <div className="bg-[#1A1C20] border-b border-[#33363D] px-4 py-1.5 text-xs text-[#9C9B98] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#78A88F] animate-pulse" />
          <span>Standalone Browser Demo — <strong>The Unseen: Daily Detective Mystery</strong></span>
        </div>
        <button
          onClick={handleResetInvestigation}
          className="flex items-center gap-1.5 text-[#D5A45B] hover:text-[#B88942] transition-colors font-medium cursor-pointer"
          title="Reset case investigation to initial state"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Demo</span>
        </button>
      </div>

      {/* Top Detective Header */}
      <Header
        currentView={currentView}
        setCurrentView={setCurrentView}
        caseData={caseData}
        progress={progress}
      />

      {/* Error alert if any */}
      {error && (
        <div className="max-w-3xl mx-auto mt-4 px-4 w-full">
          <div className="bg-[#A94E4E]/20 border border-[#A94E4E] text-[#F2EFE8] px-4 py-2.5 rounded text-xs flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-[#9C9B98] hover:text-[#F2EFE8] ml-2 text-sm"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main View Area */}
      <main className="flex-1 pb-12">
        {currentView === 'briefing' && (
          <BriefingView
            caseData={caseData}
            progress={progress}
            onStart={() => setCurrentView('scene')}
            onViewBoard={() => setCurrentView('board')}
          />
        )}

        {currentView === 'scene' && (
          <SceneView
            caseData={caseData}
            progress={progress}
            onInspect={handleInspect}
            onGoToBoard={() => setCurrentView('board')}
            onGoToDeduce={() => setCurrentView('deduce')}
          />
        )}

        {currentView === 'board' && (
          <BoardView
            caseData={caseData}
            progress={progress}
            onSelectClue={(clue) => setSelectedClue(clue)}
            onGoToScene={() => setCurrentView('scene')}
            onGoToDeduce={() => setCurrentView('deduce')}
          />
        )}

        {currentView === 'deduce' && (
          <DeduceView
            caseData={caseData}
            progress={progress}
            onSubmit={handleSubmitDeduction}
            onGoToScene={() => setCurrentView('scene')}
            onGoToBoard={() => setCurrentView('board')}
            isDeducing={isDeducing}
            error={error}
          />
        )}

        {currentView === 'verdict' && (
          <VerdictView
            caseData={caseData}
            progress={progress}
            onViewBoard={() => setCurrentView('board')}
            onViewLeaderboard={() => setCurrentView('leaderboard')}
          />
        )}

        {currentView === 'leaderboard' && (
          <LeaderboardView
            daily={leaderboard}
            communityStats={communityStats}
          />
        )}
      </main>

      {/* Forensic Clue Inspection Modal */}
      <EvidenceModal
        clue={selectedClue}
        onClose={() => setSelectedClue(null)}
        onGoToBoard={() => setCurrentView('board')}
        remainingInspections={progress.remainingInspections}
      />
    </div>
  );
};
