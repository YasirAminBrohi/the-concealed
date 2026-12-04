export type CaseDifficulty = 'Easy' | 'Medium' | 'Hard';

export type InspectableObject = {
  id: string;
  name: string;
  description: string;
  icon: string;
  sceneX: number;
  sceneY: number;
  accessibilityLabel: string;
};

export type VisualClueType =
  | 'clock'
  | 'ticket'
  | 'footprints'
  | 'cctv'
  | 'logbook'
  | 'suitcase'
  | 'painting'
  | 'safe'
  | 'poison'
  | 'watch'
  | 'feather'
  | 'briefcase';

export type ClueEvidence = {
  objectId: string;
  title: string;
  evidenceText: string;
  detailedObservation: string;
  visualType: VisualClueType;
};

export type PublicCaseData = {
  id: string;
  caseNumber: string;
  title: string;
  difficulty: CaseDifficulty;
  location: string;
  incidentTime: string;
  incidentDate: string;
  introduction: string;
  objective: string;
  maxInspections: number;
  objects: InspectableObject[];
  isRevealed: boolean;
  revealDate: string;
  officialSolution?: string;
  officialExplanation?: string;
};

export type PlayerProgress = {
  caseId: string;
  inspectedObjectIds: string[];
  discoveredEvidence: ClueEvidence[];
  remainingInspections: number;
  submittedDeduction?: string;
  isSubmitted: boolean;
  evaluation?: EvaluationResult;
  submittedAt?: string;
};

export type PlayerStats = {
  totalPlayed: number;
  casesSolved: number;
  averageScore: number;
  bestScore: number;
  currentStreak: number;
  longestStreak: number;
  lastPlayedDate?: string;
};

export type EvaluationVerdict =
  | 'correct'
  | 'mostly_correct'
  | 'partially_correct'
  | 'incorrect';

export type EvaluationResult = {
  score: number;
  verdict: EvaluationVerdict;
  conclusionScore: number;
  evidenceScore: number;
  reasoningScore: number;
  matchedFacts: string[];
  missingFacts: string[];
  feedback: string;
  evaluatedAt: string;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  score: number;
  conclusionScore: number;
  evidenceScore: number;
  reasoningScore: number;
  submittedAt: string;
};

export type CommunityStats = {
  totalDetectives: number;
  correctPercentage: number;
  averageScore: number;
  mostInspectedObject: string;
  recentSubmissionsCount: number;
};
