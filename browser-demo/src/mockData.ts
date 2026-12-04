import type { PublicCaseData, ClueEvidence, EvaluationResult, LeaderboardEntry, CommunityStats } from './types';

export const mockCaseData: PublicCaseData = {
  id: 'case-001',
  caseNumber: 'CASE #001',
  title: 'The Last Train',
  difficulty: 'Easy',
  location: 'Northbridge Station — Platform 3',
  incidentTime: '11:47 PM',
  incidentDate: 'November 17, 2026',
  introduction:
    'At 11:30 PM, railway attendant Daniel was scheduled to lock Platform 3 following the final passenger departure. When night supervisor Hayes arrived at 11:45 PM for the shift handover, Daniel was missing. The station security gates were locked from the inside, but Daniel\'s personal mobile phone was buzzing on the bench and the final passenger express had departed at 11:38 PM without him.',
  objective:
    'Determine what happened to Daniel and explain how he departed the station using the discovered evidence.',
  maxInspections: 3,
  objects: [
    {
      id: 'station_clock',
      name: 'Station Wall Clock',
      description: 'An antique brass clock mounted high above the timetable board.',
      icon: 'clock',
      sceneX: 18,
      sceneY: 28,
      accessibilityLabel: 'Inspect the antique station wall clock',
    },
    {
      id: 'train_ticket',
      name: 'Crumpled Railway Ticket',
      description: 'A discarded yellow transit slip tucked beneath a platform bench.',
      icon: 'ticket',
      sceneX: 38,
      sceneY: 74,
      accessibilityLabel: 'Inspect the crumpled railway ticket',
    },
    {
      id: 'footprints',
      name: 'Muddy Bootprints',
      description: 'Faint tracks leading between the maintenance hatch and the supervisor booth.',
      icon: 'footprints',
      sceneX: 58,
      sceneY: 82,
      accessibilityLabel: 'Inspect the muddy bootprints on the platform floor',
    },
    {
      id: 'cctv_monitor',
      name: 'Security CCTV Console',
      description: 'A flickering CRT screen showing archived recordings of the platform.',
      icon: 'cctv',
      sceneX: 78,
      sceneY: 34,
      accessibilityLabel: 'Inspect the security CCTV monitor console',
    },
    {
      id: 'logbook',
      name: 'Supervisor Roster Logbook',
      description: 'A hardcover logbook resting on the station dispatch desk.',
      icon: 'logbook',
      sceneX: 32,
      sceneY: 48,
      accessibilityLabel: 'Inspect the supervisor roster logbook on the desk',
    },
    {
      id: 'abandoned_suitcase',
      name: 'Concealed Leather Bag',
      description: 'A worn leather duffel bag wedged behind the baggage scales.',
      icon: 'suitcase',
      sceneX: 62,
      sceneY: 52,
      accessibilityLabel: 'Inspect the concealed leather bag behind the luggage counter',
    },
  ],
  isRevealed: true,
  revealDate: '2026-11-18T00:05:00.000Z',
  officialSolution:
    'Daniel was not abducted. Facing mounting financial debt, he planned his escape from Northbridge. Knowing management rejected his shift transfer, he gave spare key #14 to trainee Miller. At 11:10 PM, Miller entered via the maintenance tunnel and took Daniel\'s high-vis jacket. While Miller acted as a visual decoy for the CCTV cameras at 11:30 PM, Daniel had already boarded the 11:15 PM southbound freight train in the crew car.',
  officialExplanation:
    'The key to solving this mystery lies in the physical discrepancies: the CCTV showed a person much shorter than Daniel locking the gate, corroborated by the two distinct sets of footprints (size 10 and size 8). The crumpled freight ticket reveals Daniel\'s true departure at 11:15 PM, explaining why the clock was stopped at 11:14 PM. The abandoned bag confirms Daniel\'s motive (debt) and proves premeditation with Miller.',
};

export const evidenceMap: Record<string, ClueEvidence> = {
  station_clock: {
    objectId: 'station_clock',
    title: 'Tampered Clock Mechanism',
    evidenceText:
      'The hands are frozen at 11:14 PM. Looking behind the casing reveals the battery backup lead was deliberately disconnected, and grease pencil marks indicate it was manually wound backward.',
    detailedObservation:
      'Whoever stopped the clock wanted anyone glancing at the wall or security cameras to believe an incident occurred before 11:15 PM.',
    visualType: 'clock',
  },
  train_ticket: {
    objectId: 'train_ticket',
    title: 'Unscheduled Freight Pass',
    evidenceText:
      'A company freight manifest ticket stamped "11:15 PM Southbound Cargo #402 — Crew Car Access Only". Daniel\'s employee ID number is penciled in the authorization box.',
    detailedObservation:
      'A freight train departed 23 minutes before the passenger express. Daniel had an authorized boarding slip for that cargo train.',
    visualType: 'ticket',
  },
  footprints: {
    objectId: 'footprints',
    title: 'Dual Footwear Tracks',
    evidenceText:
      'Two distinct sets of boot prints. One set is size 10 with worn heels (matching Daniel\'s work boots). The second set is a fresh size 8 steel-toe print arriving from the maintenance service tunnel.',
    detailedObservation:
      'A second person with size 8 boots entered through the service tunnel and met Daniel on the platform before the passenger train arrived.',
    visualType: 'footprints',
  },
  cctv_monitor: {
    objectId: 'cctv_monitor',
    title: 'Discrepant Video Footage',
    evidenceText:
      'Camera 4 recorded a figure wearing Daniel\'s distinctive high-visibility station jacket locking the platform gate at 11:32 PM. However, the jacket hangs noticeably loose, and the figure stands roughly 5\'8" tall—Daniel is documented as 6\'1".',
    detailedObservation:
      'The person on camera wearing Daniel\'s uniform after 11:30 PM was an impersonator.',
    visualType: 'cctv',
  },
  logbook: {
    objectId: 'logbook',
    title: 'Rejected Shift Exchange',
    evidenceText:
      'An entry from yesterday: "Attendant Daniel requested shift handover to trainee Miller for tonight due to personal urgency. Request DENIED by Head Office—Daniel required to lock up." Attached is an inventory note: "Spare master key #14 unaccounted for."',
    detailedObservation:
      'Daniel desperately wanted someone else on duty tonight. Trainee Miller was his intended replacement, and a spare key was missing.',
    visualType: 'logbook',
  },
  abandoned_suitcase: {
    objectId: 'abandoned_suitcase',
    title: 'Packed Duffel & Secret Note',
    evidenceText:
      'Inside the bag: Daniel\'s civilian passport, £2,000 in cash, an overdue debt notice threatening immediate seizure, and a handwritten note: "Miller, take my high-vis jacket at 11:10 PM. Lock Platform 3 at 11:30 so the cameras see you. I\'ll be aboard Cargo #402. Key 14 is in the locker."',
    detailedObservation:
      'Daniel orchestrated his own escape to flee loan sharks, using trainee Miller as a costumed body double to fake his presence until he was safely gone.',
    visualType: 'suitcase',
  },
};

export function getEvidenceForObject(objectId: string): ClueEvidence | null {
  return evidenceMap[objectId] || null;
}

export function generateEvaluation(deduction: string): EvaluationResult {
  const lowerDeduction = deduction.toLowerCase();
  
  let conclusionScore = 0;
  let evidenceScore = 0;
  let reasoningScore = 0;
  const matchedFacts: string[] = [];
  const missingFacts: string[] = [];
  
  // Check for key conclusion elements
  if (lowerDeduction.includes('daniel') && (lowerDeduction.includes('escape') || lowerDeduction.includes('flee') || lowerDeduction.includes('left') || lowerDeduction.includes('staged'))) {
    conclusionScore += 15;
    matchedFacts.push('Daniel left intentionally / was not a victim of foul play');
  } else {
    missingFacts.push('Daniel left intentionally / was not a victim of foul play');
  }
  
  if (lowerDeduction.includes('miller') || lowerDeduction.includes('trainee') || lowerDeduction.includes('impersonator') || lowerDeduction.includes('decoy') || lowerDeduction.includes('body double')) {
    conclusionScore += 15;
    matchedFacts.push('An accomplice or impersonator (Miller) wore Daniel\'s jacket/uniform as a decoy');
  } else {
    missingFacts.push('An accomplice or impersonator (Miller) wore Daniel\'s jacket/uniform as a decoy');
  }
  
  if (lowerDeduction.includes('freight') || lowerDeduction.includes('cargo') || lowerDeduction.includes('11:15') || lowerDeduction.includes('train')) {
    conclusionScore += 10;
    matchedFacts.push('Daniel boarded the 11:15 PM freight train to escape');
  } else {
    missingFacts.push('Daniel boarded the 11:15 PM freight train to escape');
  }
  
  // Evidence usage
  const evidenceKeywords = ['cctv', 'camera', 'footprint', 'boot', 'clock', 'ticket', 'suitcase', 'bag', 'logbook', 'key'];
  let evidenceCount = 0;
  evidenceKeywords.forEach(keyword => {
    if (lowerDeduction.includes(keyword)) evidenceCount++;
  });
  evidenceScore = Math.min(35, evidenceCount * 8);
  
  // Reasoning quality
  if (deduction.length > 100) reasoningScore += 8;
  if (deduction.length > 200) reasoningScore += 8;
  if (lowerDeduction.includes('because') || lowerDeduction.includes('therefore') || lowerDeduction.includes('however') || lowerDeduction.includes('since')) {
    reasoningScore += 9;
  }
  
  const totalScore = conclusionScore + evidenceScore + reasoningScore;
  
  let verdict: EvaluationResult['verdict'] = 'incorrect';
  if (totalScore >= 70) verdict = 'correct';
  else if (totalScore >= 50) verdict = 'mostly_correct';
  else if (totalScore >= 30) verdict = 'partially_correct';
  
  const feedbackMessages = [
    verdict === 'correct' 
      ? 'Outstanding detective work! You pieced together the key evidence and correctly identified how Daniel orchestrated his own disappearance.'
      : verdict === 'mostly_correct'
      ? 'Good investigation! You identified most of the key elements. Consider how the physical evidence connects to the timeline.'
      : verdict === 'partially_correct'
      ? 'You\'re on the right track. Review the evidence more carefully - focus on the discrepancies in the CCTV footage and the bootprints.'
      : 'Your theory doesn\'t align with the evidence. Examine the clues more carefully - pay attention to physical details like height differences and timing.',
  ];
  
  return {
    score: totalScore,
    verdict,
    conclusionScore,
    evidenceScore,
    reasoningScore,
    matchedFacts,
    missingFacts,
    feedback: feedbackMessages[0] || 'Review the evidence and try again.',
    evaluatedAt: new Date().toISOString(),
  };
}

export const mockLeaderboard: LeaderboardEntry[] = [
  { rank: 1, username: 'Sherlock_H', score: 95, conclusionScore: 38, evidenceScore: 32, reasoningScore: 25, submittedAt: new Date(Date.now() - 3600000).toISOString() },
  { rank: 2, username: 'Poirot_Fan', score: 88, conclusionScore: 35, evidenceScore: 30, reasoningScore: 23, submittedAt: new Date(Date.now() - 7200000).toISOString() },
  { rank: 3, username: 'MissMarple', score: 82, conclusionScore: 32, evidenceScore: 28, reasoningScore: 22, submittedAt: new Date(Date.now() - 10800000).toISOString() },
  { rank: 4, username: 'Detective2024', score: 75, conclusionScore: 30, evidenceScore: 25, reasoningScore: 20, submittedAt: new Date(Date.now() - 14400000).toISOString() },
  { rank: 5, username: 'NoirReader', score: 68, conclusionScore: 28, evidenceScore: 22, reasoningScore: 18, submittedAt: new Date(Date.now() - 18000000).toISOString() },
];

export const mockCommunityStats: CommunityStats = {
  totalDetectives: 847,
  correctPercentage: 42,
  averageScore: 61,
  mostInspectedObject: 'Station Wall Clock',
  recentSubmissionsCount: 23,
};
