import type { CefrLevel } from "../roadmap";
import type { TranslationRequest } from "../lookup/types";

export type AiCapability = "explanation" | "coach" | "conversation" | "translation";

export interface AiCapabilitiesResponse {
  available: boolean;
  capabilities: Record<AiCapability, boolean>;
}

export interface AIExplanationRequest {
  operation: "explanation";
  level: CefrLevel;
  language: "vi";
  contentId: string;
  contentType: "vocabulary" | "sentence";
  activityType: string;
  prompt: string;
  expectedAnswer: string;
  learnerAnswer: string;
  meaningVi: string;
  localExplanation: string;
  requestKind: "why" | "simpler" | "example" | "meaning";
  mistakeState: "correct" | "first-wrong" | "revealed";
}

export interface AIExplanationResponse {
  explanation: string;
  example?: string;
}

export interface CoachAssistRequest {
  operation: "coach";
  level: CefrLevel;
  language: "vi";
  theme: string;
  currentStage: string;
  currentContent: string;
  plannerReason: string;
  repeatedFailure: boolean;
  recentlyRecovered: boolean;
  learnerQuestion: string;
}

export interface CoachAssistResponse { message: string; }

export type ConversationScenarioId = "introduce-yourself" | "order-coffee" | "family" | "daily-routine" | "directions" | "appointment" | "weekend-plans";
export interface ConversationTurn { role: "learner" | "coach"; text: string; }
export interface ConversationTurnRequest {
  operation: "conversation";
  level: CefrLevel;
  language: "vi";
  scenarioId: ConversationScenarioId;
  scenario: string;
  learnerGoal: string;
  targetPhrases: string[];
  turns: ConversationTurn[];
  learnerMessage: string;
}
export interface ConversationTurnResponse {
  reply: string;
  feedback?: string;
  improvedPhrase?: string;
  shouldEnd: boolean;
}

export type AiGatewayRequest = AIExplanationRequest | CoachAssistRequest | ConversationTurnRequest | TranslationRequest;
