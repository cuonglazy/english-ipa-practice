import type { CefrLevel } from "../roadmap";
import type { LearningSessionHistory } from "../storage";
import type { LearnerLifecycle } from "./contract";
import type { DailyLessonPlan } from "./dailyLesson";
import type { ErrorIntelligenceSnapshot } from "./errorIntelligence";
import { learningDaysInWindow } from "./learningHistory";

export interface CoachContextModel {
  level: CefrLevel;
  learnerState: LearnerLifecycle;
  theme?: string;
  reviewDueCount: number;
  recurringErrorCount: number;
  recoveredRecentlyCount: number;
  recentLearningDays: number;
  lastLesson?: {
    date: string;
    theme: string;
    mistakes: number;
    recovered: number;
    strengthened: number;
  };
  plannerReasons: string[];
}

export function buildCoachContext(options: {
  level: CefrLevel;
  learnerState: LearnerLifecycle;
  plan?: DailyLessonPlan;
  reviewDueCount: number;
  errors: ErrorIntelligenceSnapshot;
  history: LearningSessionHistory[];
  now: number;
}): CoachContextModel {
  const last = [...options.history].sort((a, b) => b.completedAt - a.completedAt)[0];
  return {
    level: options.level,
    learnerState: options.learnerState,
    theme: options.plan?.focus,
    reviewDueCount: options.reviewDueCount,
    recurringErrorCount: options.errors.recurring.length,
    recoveredRecentlyCount: options.errors.recoveredRecently.length,
    recentLearningDays: learningDaysInWindow(options.history, options.now),
    lastLesson: last ? {
      date: last.date,
      theme: last.theme,
      mistakes: last.mistakeContentIds.length,
      recovered: last.recoveredContentIds.length,
      strengthened: last.strengthenedContentIds.length,
    } : undefined,
    plannerReasons: [...new Set(options.plan?.activities.map((activity) => activity.reasonSelected) ?? [])],
  };
}
