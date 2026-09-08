import type { DailyLessonActivity, DailyLessonPlan } from "./dailyLesson";
import type {
  DailyLessonSession,
  DailyLessonSummary,
  LearningHistoryArchive,
  LearningHistoryStore,
  LearningSessionHistory,
} from "../storage";

export const LEARNING_HISTORY_RECENT_LIMIT = 60;
export const LEARNING_HISTORY_ID_LIMIT = 240;

export function createEmptyLearningHistoryStore(): LearningHistoryStore {
  return {
    schemaVersion: 1,
    recent: [],
    archive: {
      sessionCount: 0,
      durationSeconds: 0,
      activityCount: 0,
      recoveredCount: 0,
      failedRecoveryCount: 0,
      learningDays: [],
      topicCounts: {},
      sessionIds: [],
    },
  };
}

/** Pure reducer used by local persistence and tests. A session ID can be applied only once. */
export function appendLearningSessionHistory(
  history: LearningHistoryStore,
  record: LearningSessionHistory,
) {
  if (history.recent.some((item) => item.id === record.id) || history.archive.sessionIds.includes(record.id)) {
    return { history, inserted: false };
  }

  const ordered = [record, ...history.recent].sort((a, b) => b.completedAt - a.completedAt);
  const overflow = ordered.slice(LEARNING_HISTORY_RECENT_LIMIT);
  const archive = overflow.reduce<LearningHistoryArchive>((summary, item) => ({
    sessionCount: summary.sessionCount + 1,
    durationSeconds: summary.durationSeconds + item.durationSeconds,
    activityCount: summary.activityCount + item.activityCount,
    recoveredCount: summary.recoveredCount + item.recoveredContentIds.length,
    failedRecoveryCount: summary.failedRecoveryCount + item.failedRecoveryContentIds.length,
    learningDays: [...new Set([...summary.learningDays, item.date])].sort().slice(-365),
    topicCounts: { ...summary.topicCounts, [item.theme]: (summary.topicCounts[item.theme] ?? 0) + 1 },
    sessionIds: [...new Set([...summary.sessionIds, item.id])].slice(-LEARNING_HISTORY_ID_LIMIT),
  }), history.archive);

  return {
    inserted: true,
    history: {
      schemaVersion: 1 as const,
      recent: ordered.slice(0, LEARNING_HISTORY_RECENT_LIMIT),
      archive,
    },
  };
}

function unique(values: string[]) {
  return [...new Set(values)];
}

function idsForBucket(activities: DailyLessonActivity[], bucket: DailyLessonActivity["sourceBucket"]) {
  return unique(activities.filter((activity) => activity.sourceBucket === bucket).map((activity) => activity.contentId));
}

export function createLearningSessionHistory(
  plan: DailyLessonPlan,
  session: DailyLessonSession,
  summary: DailyLessonSummary,
  completedAt: number,
  resolvedActivities: DailyLessonActivity[] = plan.activities,
): LearningSessionHistory {
  const mistakeContentIds = unique(resolvedActivities.filter((activity) => {
    const outcome = session.outcomes[activity.id];
    return Boolean(outcome && (!outcome.correct || outcome.attempts > 1));
  }).map((activity) => activity.contentId));
  const failedRecoveryContentIds = unique(Object.values(session.recoveries).filter((recovery) => recovery.status === "unresolved").map((recovery) => recovery.contentId));
  const sessionId = session.sessionId ?? `${plan.id}:${session.startedAt}`;
  const contentIds = unique(resolvedActivities.map((activity) => activity.contentId));
  return {
    schemaVersion: 1,
    id: sessionId,
    sessionId,
    lessonId: plan.id,
    date: plan.date,
    completedAt,
    durationSeconds: summary.durationSeconds,
    theme: plan.focus,
    topicIds: unique(plan.activities.map((activity) => activity.topicId)),
    learnerState: plan.lifecycle,
    activityCount: resolvedActivities.length,
    uniqueContentCount: contentIds.length,
    contentIds,
    newContentIds: idsForBucket(resolvedActivities, "new"),
    reviewContentIds: idsForBucket(resolvedActivities, "review"),
    weakContentIds: idsForBucket(resolvedActivities, "learning"),
    mistakeContentIds,
    recoveredContentIds: unique(summary.recoveredContentIds),
    failedRecoveryContentIds,
    strengthenedContentIds: unique(summary.strengthenedContentIds),
    activityKinds: unique(resolvedActivities.map((activity) => activity.kind)),
    correctActivities: summary.correctActivities,
  };
}

export function learningDaysInWindow(history: LearningSessionHistory[], now: number, days = 7) {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return new Set(history.filter((session) => session.completedAt >= cutoff).map((session) => session.date)).size;
}
