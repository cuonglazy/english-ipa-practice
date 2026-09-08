import { isSentenceItem, normalizeAnswer, type LearningContentType } from "../catalog";
import { getCatalogIndex, type ResolvedLearningContent } from "../data/catalogRepository";
import type { CefrLevel, LearningGoalId } from "../roadmap";
import type { ContentProgress, DailyLessonRecovery, DailyLessonSession } from "../storage";
import { resolveLearnerLifecycle, type LearnerLifecycle } from "./contract";
import { deriveMasteryStatus } from "./mastery";
import { planDailyLessonContent, type LessonContentBucket, type LessonDifficultyRole, type PlannedLessonSlot } from "./lessonPlanner";

export type LessonStage = "learn" | "use" | "remember";
export type LessonActivityKind = "learn-card" | "reading-choice" | "guided-completion" | "listening" | "writing" | "recall";

export interface DailyLessonActivity {
  id: string;
  stage: LessonStage;
  kind: LessonActivityKind;
  contentId: string;
  contentType: LearningContentType;
  topicId: string;
  topicLabel: string;
  title: string;
  answer: string;
  acceptedAnswers: string[];
  meaning: string;
  ipa: string;
  example?: string;
  explanation: string;
  hint: string;
  choices?: string[];
  level?: CefrLevel;
  isReview: boolean;
  isNew: boolean;
  recoveryOf?: string;
  promptText?: string;
  sourceBucket: LessonContentBucket;
  difficultyRole: LessonDifficultyRole;
  reasonSelected: string;
  relatedContentId?: string;
}

export interface DailyLessonPlan {
  id: string;
  date: string;
  level: CefrLevel;
  title: string;
  focus: string;
  objective: string;
  reviewCount: number;
  lifecycle: LearnerLifecycle;
  estimatedMinutes: number;
  activities: DailyLessonActivity[];
  activityMix: Record<LessonContentBucket, number>;
  uniqueContentMix: Record<LessonContentBucket, number>;
}

function unique<T>(items: T[]) {
  return [...new Set(items)];
}

function stableOrder<T>(items: T[], seed: string, key: (item: T) => string) {
  const hash = (value: string) => {
    let output = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      output ^= value.charCodeAt(index);
      output = Math.imul(output, 16777619);
    }
    return output >>> 0;
  };
  return [...items].sort((a, b) => hash(`${seed}:${key(a)}`) - hash(`${seed}:${key(b)}`));
}

function meaningChoices(entry: ResolvedLearningContent, pool: ResolvedLearningContent[], seed: string) {
  const distractors = stableOrder(
    pool.filter((candidate) => candidate.contentId !== entry.contentId),
    `${seed}:choices:${entry.contentId}`,
    (candidate) => candidate.contentId,
  ).map((candidate) => candidate.item.meaning);
  return stableOrder(unique([entry.item.meaning, ...distractors]).slice(0, 4), `${seed}:answer:${entry.contentId}`, (value) => value);
}

function toActivity(
  entry: ResolvedLearningContent,
  index: number,
  pool: ResolvedLearningContent[],
  seed: string,
  reviewIds: Set<string>,
  newIds: Set<string>,
  planning: PlannedLessonSlot,
): DailyLessonActivity {
  const sentence = isSentenceItem(entry.item);
  const stage: LessonStage = planning.stage;
  const kind: LessonActivityKind = planning.kind;
  let title: string;
  let structure: string | undefined;
  let acceptedAnswers: string[];
  if (isSentenceItem(entry.item)) {
    title = entry.item.sentence;
    structure = entry.item.structure;
    acceptedAnswers = [entry.item.sentence];
  } else {
    title = entry.item.word;
    structure = entry.item.definitionEn;
    acceptedAnswers = [entry.item.word, ...(entry.item.alternativeForms ?? [])];
  }
  const wordCount = title.trim().split(/\s+/).length;

  const activity: DailyLessonActivity = {
    id: `${stage}-${index + 1}-${entry.contentId}`,
    stage,
    kind,
    contentId: entry.contentId,
    contentType: entry.contentType,
    topicId: entry.topicId,
    topicLabel: entry.topicLabel,
    title,
    answer: title,
    acceptedAnswers,
    meaning: entry.item.meaning,
    ipa: entry.item.ipa,
    example: entry.item.examples[0],
    explanation: structure || (sentence
      ? "Chú ý thứ tự từ và cách câu diễn đạt ý trong ngữ cảnh."
      : "Hãy nối từ này với nghĩa, âm đọc và một ví dụ thực tế."),
    hint: sentence
      ? `Đáp án có ${wordCount} từ và bắt đầu bằng “${title.charAt(0)}”.`
      : `Từ bắt đầu bằng “${title.charAt(0)}” và có ${title.length} chữ cái.`,
    choices: meaningChoices(entry, pool, seed),
    level: entry.item.level,
    isReview: planning.sourceBucket === "review" || reviewIds.has(entry.contentId),
    isNew: newIds.has(entry.contentId),
    sourceBucket: planning.sourceBucket,
    difficultyRole: planning.difficultyRole,
    reasonSelected: planning.reasonSelected,
    relatedContentId: planning.relatedContentId,
  };

  if (kind !== "guided-completion") return activity;
  const words = title.trim().split(/\s+/);
  const rawAnswer = words.pop() ?? title;
  const completionAnswer = rawAnswer.replace(/[.,!?;:]$/g, "");
  return {
    ...activity,
    answer: completionAnswer,
    acceptedAnswers: [completionAnswer],
    promptText: `${words.join(" ")} ____${/[?!]$/.test(rawAnswer) ? rawAnswer.at(-1) : "."}`,
    hint: `Điền từ cuối. Từ bắt đầu bằng “${completionAnswer.charAt(0)}”.`,
    explanation: `Nội dung đã được chuẩn bị trước trong bài. Hãy hoàn thành phần còn thiếu.`,
  };
}

const topicNamesVi: Record<string, string> = {
  "daily-life": "đời sống hằng ngày", family: "gia đình", jobs: "công việc",
  travel: "du lịch", food: "ăn uống", hobbies: "sở thích", technology: "công nghệ",
  education: "học tập", health: "sức khỏe", nature: "thiên nhiên", dreams: "ước mơ",
  daily: "hội thoại hằng ngày", "wh-question": "câu hỏi thường dùng",
  conditional: "câu điều kiện", wish: "mong ước và giả định",
};

function lessonStory(entries: ResolvedLearningContent[], reviewIds: Set<string>) {
  const counts = new Map<string, number>();
  entries.forEach((entry) => counts.set(entry.topicId, (counts.get(entry.topicId) ?? 0) + 1));
  const topicIds = [...counts].sort((a, b) => b[1] - a[1]).map(([topicId]) => topicId).slice(0, 2);
  const labels = topicIds.map((topicId) => entries.find((entry) => entry.topicId === topicId)?.topicLabel ?? topicId);
  const viLabels = topicIds.map((topicId) => topicNamesVi[topicId] ?? topicId);
  const reviewCount = entries.filter((entry) => reviewIds.has(entry.contentId)).length;
  const objective = `Luyện từ và câu về ${viLabels.join(" và ")}${reviewCount > 0 ? `, đồng thời ôn lại ${reviewCount} mục từ trước.` : "."}`;
  return { title: labels.join(" & ") || "Everyday English", objective, reviewCount };
}

export interface BuildDailyLessonOptions {
  date: string;
  level: CefrLevel;
  goal: LearningGoalId;
  userSeed: string;
  progress: Record<string, ContentProgress>;
  reviewIds: string[];
  errorSignals?: Record<string, { priority: number; repeatedFailure: boolean; recentlyRecovered: boolean }>;
  recentThemeTopicIds?: string[][];
}

export async function buildDailyLessonPlan(options: BuildDailyLessonOptions) {
  const index = await getCatalogIndex();
  const entries = [...index.values()];
  const totalAttempts = Object.values(options.progress).reduce((sum, item) => sum + item.attempts, 0);
  const lifecycle = resolveLearnerLifecycle(Object.keys(options.progress).length, totalAttempts);
  const reviewIds = new Set(options.reviewIds.filter((contentId) => deriveMasteryStatus(options.progress[contentId]) === "review"));
  const seed = `${options.date}:${options.level}:${options.goal}:${options.userSeed}`;
  const plannerProgress = Object.fromEntries(Object.entries(options.progress).map(([contentId, progress]) => [contentId, {
    attempts: progress.attempts,
    accuracy: progress.attempts ? progress.correct / progress.attempts : 0,
    latestCorrect: progress.latestCorrect,
    lastSeenAt: progress.lastSeenAt,
    status: deriveMasteryStatus(progress),
    errorPriority: options.errorSignals?.[contentId]?.priority,
    repeatedFailure: options.errorSignals?.[contentId]?.repeatedFailure,
    recentlyRecovered: options.errorSignals?.[contentId]?.recentlyRecovered,
  }]));
  const planning = planDailyLessonContent({
    date: options.date,
    userSeed: options.userSeed,
    level: options.level,
    goal: options.goal,
    lifecycle,
    candidates: entries.map((entry) => ({
      contentId: entry.contentId,
      contentType: entry.contentType,
      topicId: entry.topicId,
      level: entry.item.level,
      text: isSentenceItem(entry.item) ? entry.item.sentence : entry.item.word,
      topicLabel: entry.topicLabel,
      meaningVi: entry.item.meaning,
    })),
    progress: plannerProgress,
    reviewIds: [...reviewIds],
    recentThemeTopicIds: options.recentThemeTopicIds,
  });
  if (planning.slots.length < 8) throw new Error("Không đủ nội dung phù hợp để tạo Daily Lesson.");

  const selectedEntries = planning.slots.map((slot) => index.get(slot.contentId)).filter((entry): entry is ResolvedLearningContent => Boolean(entry));
  const storyEntries = unique(selectedEntries.map((entry) => entry.contentId)).map((contentId) => index.get(contentId)!);
  const newIds = new Set(entries.filter((entry) => !options.progress[entry.contentId]).map((entry) => entry.contentId));
  const activities = planning.slots.flatMap((slot, activityIndex) => {
    const entry = index.get(slot.contentId);
    return entry ? [toActivity(entry, activityIndex, entries, seed, reviewIds, newIds, slot)] : [];
  });
  const story = lessonStory(storyEntries, reviewIds);
  const foundation = lifecycle === "new" || lifecycle === "foundation";

  return {
    id: `daily-${options.date}-${options.level}-${options.goal}`,
    date: options.date,
    level: foundation ? "A1" : options.level,
    title: foundation ? "Greetings & Everyday Life" : story.title,
    focus: foundation ? "Greetings & Everyday Life" : story.title,
    objective: foundation ? "Làm quen từ và câu rất cơ bản, sau đó nhận biết và dùng lại với hướng dẫn." : story.objective,
    reviewCount: planning.uniqueContentMix.review,
    lifecycle,
    estimatedMinutes: Math.max(5, Math.min(10, Math.round(activities.length * 0.7))),
    activities,
    activityMix: planning.activityMix,
    uniqueContentMix: planning.uniqueContentMix,
  } satisfies DailyLessonPlan;
}

export function answerMatches(value: string, activity: DailyLessonActivity) {
  return activity.acceptedAnswers.some((answer) => normalizeAnswer(answer) === normalizeAnswer(value));
}

export function createInitialLessonSession(plan: DailyLessonPlan): DailyLessonSession {
  const startedAt = Date.now();
  return {
    schemaVersion: 2,
    sessionId: `${plan.id}:${startedAt}`,
    lessonId: plan.id,
    date: plan.date,
    activityIndex: 0,
    outcomes: {},
    activityOrder: plan.activities.map((activity) => activity.id),
    recoveries: {},
    startedAt,
    planSnapshot: plan,
  };
}

function recoveryActivity(
  plan: DailyLessonPlan,
  recovery: DailyLessonRecovery,
  stage: LessonStage,
) {
  const source = plan.activities.find((activity) => activity.id === recovery.sourceActivityId);
  if (!source) return null;
  const kind: LessonActivityKind = source.kind === "reading-choice" || source.kind === "learn-card"
    ? "recall"
    : "reading-choice";
  return {
    ...source,
    id: recovery.id,
    stage,
    kind,
    isReview: true,
    recoveryOf: recovery.id,
  } satisfies DailyLessonActivity;
}

export function resolveSessionActivities(plan: DailyLessonPlan, session: DailyLessonSession) {
  const baseById = new Map(plan.activities.map((activity) => [activity.id, activity]));
  const order = session.activityOrder.length > 0
    ? session.activityOrder
    : plan.activities.map((activity) => activity.id);

  const safeFinishSource = (finishIndex: number) => {
    const earlierIds = order.slice(0, finishIndex).reverse();
    for (const activityId of earlierIds) {
      const outcome = session.outcomes[activityId];
      if (!outcome?.correct || outcome.assessed === false) continue;
      const recovery = session.recoveries[activityId];
      const source = recovery
        ? baseById.get(recovery.sourceActivityId)
        : baseById.get(activityId);
      if (!source || source.difficultyRole === "challenge") continue;
      if (Object.values(session.recoveries).some((item) => item.contentId === source.contentId && item.status === "unresolved")) continue;
      return { source, recovered: Boolean(recovery) };
    }
    return undefined;
  };

  return order.flatMap((activityId, index): DailyLessonActivity[] => {
    const base = baseById.get(activityId);
    if (base) {
      if (base.difficultyRole !== "confidence-finish") return [base];
      const safe = safeFinishSource(index);
      if (!safe) return [base];
      return [{
        ...safe.source,
        id: base.id,
        stage: "remember",
        kind: "reading-choice",
        difficultyRole: "confidence-finish",
        reasonSelected: safe.recovered
          ? "recovered successfully earlier in this lesson and reused for a safe confidence finish"
          : "answered successfully earlier in this lesson and reused for a safe confidence finish",
        recoveryOf: undefined,
      }];
    }
    const recovery = session.recoveries[activityId];
    if (!recovery) return [];

    const nearbyBase = order.slice(index + 1).map((id) => baseById.get(id)).find(Boolean)
      ?? [...order.slice(0, index)].reverse().map((id) => baseById.get(id)).find(Boolean);
    const activity = recoveryActivity(plan, recovery, nearbyBase?.stage ?? "remember");
    return activity ? [activity] : [];
  });
}

export function queueLessonRecovery(
  plan: DailyLessonPlan,
  session: DailyLessonSession,
  activity: DailyLessonActivity,
): DailyLessonSession {
  if (activity.recoveryOf || Object.values(session.recoveries).some((item) => item.contentId === activity.contentId)) {
    return session;
  }
  if (Object.keys(session.recoveries).length >= 2) return session;

  const order = session.activityOrder.length > 0
    ? [...session.activityOrder]
    : plan.activities.map((item) => item.id);
  const remainingAfterDelay = order.length - (session.activityIndex + 1);
  if (remainingAfterDelay < 2) return session;

  const recoveryId = `recovery-${activity.contentId}`;
  const insertAt = Math.min(session.activityIndex + 3, order.length);
  order.splice(insertAt, 0, recoveryId);
  return {
    ...session,
    activityOrder: order,
    recoveries: {
      ...session.recoveries,
      [recoveryId]: {
        id: recoveryId,
        sourceActivityId: activity.recoveryOf
          ? session.recoveries[activity.recoveryOf]?.sourceActivityId ?? activity.id
          : activity.id,
        contentId: activity.contentId,
        status: "pending",
      },
    },
  };
}
