import { buildDailyLessonPlan, type BuildDailyLessonOptions, type DailyLessonActivity, type DailyLessonPlan } from "./dailyLesson";
import { buildErrorIntelligence, type ErrorIntelligenceSnapshot } from "./errorIntelligence";
import { personalizedCoachCopy, type PersonalizedCoachMoment } from "./coachCopy";
import type { CoachContextModel } from "./coachContext";
import type { LearningSessionHistory, PracticeResult } from "../storage";
import type { AIExplanationRequest, AIExplanationResponse, CoachAssistRequest, CoachAssistResponse, ConversationTurnRequest, ConversationTurnResponse } from "./aiContracts";
import { remoteAICoachProvider, remoteAIConversationProvider, remoteAIExplanationProvider } from "./aiClient";

export type LocalLessonPlannerRequest = BuildDailyLessonOptions & {
  results: PracticeResult[];
  history: LearningSessionHistory[];
  now: number;
};

export interface LessonPlannerProvider {
  build(request: LocalLessonPlannerRequest): Promise<DailyLessonPlan>;
}

export interface CoachProvider {
  message(moment: PersonalizedCoachMoment, context: CoachContextModel, details?: { recoveredCount?: number; strengthenedCount?: number; repeatedFailure?: boolean; recentlyRecovered?: boolean }): string;
}

export interface FeedbackProvider {
  message(correct: boolean, attempts: number): string;
}

export interface ExplanationProvider {
  explain(activity: DailyLessonActivity): string;
}

export interface ConversationProvider {
  readonly available: boolean;
}

export interface RemoteExplanationProvider {
  explain(request: AIExplanationRequest): Promise<AIExplanationResponse>;
}

export interface RemoteCoachProvider {
  assist(request: CoachAssistRequest): Promise<CoachAssistResponse>;
}

export interface RemoteConversationProvider {
  turn(request: ConversationTurnRequest): Promise<ConversationTurnResponse>;
}

export const localLessonPlanner: LessonPlannerProvider = {
  build({ results, history, now, ...options }) {
    const errors = buildErrorIntelligence(results, options.progress, now);
    const errorSignals = Object.fromEntries(Object.entries(errors.byContent).map(([contentId, memory]) => [contentId, {
      priority: memory.priority,
      repeatedFailure: memory.recurring,
      recentlyRecovered: memory.recentlyRecovered,
    }]));
    const recentThemeTopicIds = [...history].sort((a, b) => b.completedAt - a.completedAt).slice(0, 2).map((session) => session.topicIds ?? []);
    return buildDailyLessonPlan({ ...options, errorSignals, recentThemeTopicIds });
  },
};

export const localCoachProvider: CoachProvider = {
  message: personalizedCoachCopy,
};

export const localFeedbackProvider: FeedbackProvider = {
  message: (correct, attempts) => correct ? "Đúng rồi. Bạn đang nhớ tốt hơn." : attempts <= 1 ? "Xem gợi ý rồi thử lại nhé." : "Xem đáp án và thử nhớ lại ở phần sau.",
};

export const localExplanationProvider: ExplanationProvider = {
  explain: (activity) => activity.explanation,
};

export const localConversationProvider: ConversationProvider = Object.freeze({ available: false });

export const localLearningProviders = Object.freeze({
  lessonPlanner: localLessonPlanner,
  coach: localCoachProvider,
  feedback: localFeedbackProvider,
  explanation: localExplanationProvider,
  conversation: localConversationProvider,
});

export const aiLearningProviders: {
  explanation: RemoteExplanationProvider;
  coach: RemoteCoachProvider;
  conversation: RemoteConversationProvider;
} = Object.freeze({
  explanation: remoteAIExplanationProvider,
  coach: remoteAICoachProvider,
  conversation: remoteAIConversationProvider,
});

export function buildLocalErrorSnapshot(results: PracticeResult[], progress: BuildDailyLessonOptions["progress"], now: number): ErrorIntelligenceSnapshot {
  return buildErrorIntelligence(results, progress, now);
}
