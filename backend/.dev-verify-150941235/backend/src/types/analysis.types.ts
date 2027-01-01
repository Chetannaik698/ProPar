export interface HistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AnalysisRequest {
  prompt: string;
  platform?: PlatformId;
  clarificationAnswers?: ClarificationAnswer[];
  history?: HistoryItem[];
}

export const ANALYSIS_PLATFORMS = ['chatgpt', 'claude', 'gemini', 'linkedin', 'gmail'] as const;
export type PlatformId = (typeof ANALYSIS_PLATFORMS)[number];

export interface ClarificationAnswer {
  questionId: string;
  question?: string | undefined;
  answer: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  reason: string;
  expectedImprovement: string;
  informationGain: string;
  type: 'multiple-choice' | 'text';
  options?: string[];
}

export interface MissingContextItem {
  item: string;
  whyItMatters: string;
  expectedImpact: string;
}

export interface AssumptionAnalysisItem {
  assumption: string;
  risk: string;
  detectedBecause: string;
  challengeQuestion?: string;
}

export interface RecommendationItem {
  recommendation: string;
  reason: string;
  consequence: string;
  opportunity?: string;
  expectedBenefit: string;
}

export interface ExpertConsiderationItem {
  expert: string;
  standsOut: string;
  concern: string;
  opportunity: string;
}

export interface InferredGoalItem {
  value: string;
  inferredBecause: string;
}

export interface GoalDiscovery {
  primaryGoal: InferredGoalItem;
  secondaryGoal: InferredGoalItem;
  hiddenMotivation: InferredGoalItem;
  expectedSuccess: InferredGoalItem;
  possibleFailure: InferredGoalItem;
}

export interface BlindSpotItem {
  impactRank: number;
  riskArea: string;
  blindSpot: string;
  consequence: string;
}

export interface PromptAnalysis {
  skills: string[];
  goalDiscovery: GoalDiscovery;
  intent: string;
  thinkingGap: string;
  missingContext: MissingContextItem[];
  hiddenAssumptions: AssumptionAnalysisItem[];
  blindSpots: BlindSpotItem[];
  suggestions: RecommendationItem[];
  expertConsiderations: ExpertConsiderationItem[];
  whatChanged: string[];
  thinkingScore: number;
  estimatedImprovement: string;
  improvedPrompt: string;
  needsClarification: boolean;
  clarificationQuestions: ClarificationQuestion[];
}

export interface AnalysisMeta {
  requestId: string;
  creditsRemaining?: number;
  provider: string;
  model: string;
  processingTime: string;
  version: 'v1';
}

export interface AnalysisResponse {
  success: true;
  analysis: PromptAnalysis;
  meta: AnalysisMeta;
}
