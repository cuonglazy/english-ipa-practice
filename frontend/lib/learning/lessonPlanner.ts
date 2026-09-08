import type { LearningContentType } from "../catalog";
import type { CefrLevel, LearningGoalId } from "../roadmap";
import type { LearnerLifecycle } from "./contract";
import type { MasteryStatus } from "./mastery";

export type LessonContentBucket = "new" | "learning" | "review" | "challenge";
export type LessonDifficultyRole = "warm-up" | "exposure" | "recognition" | "application" | "reinforcement" | "challenge" | "recall" | "production" | "confidence-finish";
export type PlannedActivityKind = "learn-card" | "reading-choice" | "guided-completion" | "listening" | "writing" | "recall";
export type PlannedLessonStage = "learn" | "use" | "remember";

export interface PlannerCandidate {
  contentId: string;
  contentType: LearningContentType;
  topicId: string;
  level?: CefrLevel;
  text: string;
  topicLabel?: string;
  meaningVi?: string;
}

export interface PlannerProgressSignal {
  attempts: number;
  accuracy: number;
  latestCorrect: boolean;
  lastSeenAt: number;
  status: MasteryStatus;
  errorPriority?: number;
  repeatedFailure?: boolean;
  recentlyRecovered?: boolean;
}

export interface PlannedLessonSlot {
  contentId: string;
  sourceBucket: LessonContentBucket;
  difficultyRole: LessonDifficultyRole;
  stage: PlannedLessonStage;
  kind: PlannedActivityKind;
  reasonSelected: string;
  relatedContentId?: string;
}

export interface LessonPlannerResult {
  lifecycle: LearnerLifecycle;
  themeTopicIds: string[];
  slots: PlannedLessonSlot[];
  activityMix: Record<LessonContentBucket, number>;
  uniqueContentMix: Record<LessonContentBucket, number>;
}

export const ADAPTIVE_LESSON_MIX = Object.freeze({
  learning: 3,
  review: 3,
  new: 3,
  challenge: 1,
});

const GOAL_THEMES: Record<LearningGoalId, string[][]> = {
  foundation: [["daily-life", "daily"], ["family", "wh-question"]],
  conversation: [["daily-life", "daily"], ["travel", "wh-question"], ["food", "daily"]],
  academic: [["education", "conditional"], ["technology", "conditional"], ["nature", "wish"]],
  ielts: [["education", "conditional"], ["nature", "wish"], ["technology", "wh-question"]],
  career: [["jobs", "conditional"], ["technology", "wh-question"], ["travel", "daily"]],
};

const FOUNDATION_TOPICS = ["daily-life", "family", "daily"];
const FOUNDATION_LANGUAGE = [
  "hello", "good morning", "nice to meet you", "how are you", "thank you",
  "family", "mother", "father", "parent", "brother", "sister",
  "wake up", "get up", "home", "breakfast", "water", "food",
];

const ESTABLISHED_CURVE: Array<{
  bucket: LessonContentBucket;
  role: LessonDifficultyRole;
  stage: PlannedLessonStage;
  kind: PlannedActivityKind;
  preferType?: LearningContentType;
  reuseKey?: "new-core" | "safe-finish";
}> = [
  { bucket: "learning", role: "warm-up", stage: "learn", kind: "reading-choice", preferType: "vocabulary", reuseKey: "safe-finish" },
  { bucket: "review", role: "reinforcement", stage: "learn", kind: "listening", preferType: "sentence" },
  { bucket: "new", role: "exposure", stage: "learn", kind: "learn-card", preferType: "vocabulary", reuseKey: "new-core" },
  { bucket: "new", role: "recognition", stage: "use", kind: "reading-choice", preferType: "vocabulary", reuseKey: "new-core" },
  { bucket: "review", role: "reinforcement", stage: "use", kind: "reading-choice", preferType: "vocabulary" },
  { bucket: "challenge", role: "challenge", stage: "use", kind: "guided-completion", preferType: "sentence" },
  { bucket: "learning", role: "application", stage: "use", kind: "listening", preferType: "sentence" },
  { bucket: "new", role: "application", stage: "use", kind: "guided-completion", preferType: "vocabulary", reuseKey: "new-core" },
  { bucket: "review", role: "recall", stage: "remember", kind: "recall", preferType: "sentence" },
  { bucket: "learning", role: "confidence-finish", stage: "remember", kind: "reading-choice", preferType: "vocabulary", reuseKey: "safe-finish" },
];

const FOUNDATION_CURVE: Array<{
  source: 0 | 1 | 2;
  role: LessonDifficultyRole;
  stage: PlannedLessonStage;
  kind: PlannedActivityKind;
}> = [
  { source: 0, role: "exposure", stage: "learn", kind: "learn-card" },
  { source: 0, role: "recognition", stage: "learn", kind: "reading-choice" },
  { source: 1, role: "exposure", stage: "learn", kind: "learn-card" },
  { source: 1, role: "recognition", stage: "learn", kind: "reading-choice" },
  { source: 2, role: "exposure", stage: "learn", kind: "learn-card" },
  { source: 2, role: "recognition", stage: "use", kind: "reading-choice" },
  { source: 0, role: "application", stage: "use", kind: "guided-completion" },
  { source: 1, role: "application", stage: "use", kind: "listening" },
  { source: 0, role: "recall", stage: "remember", kind: "recall" },
  { source: 2, role: "confidence-finish", stage: "remember", kind: "reading-choice" },
];

function hash(value: string) {
  let output = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    output ^= value.charCodeAt(index);
    output = Math.imul(output, 16777619);
  }
  return output >>> 0;
}

function stableOrder<T>(items: T[], seed: string, key: (item: T) => string) {
  return [...items].sort((a, b) => hash(`${seed}:${key(a)}`) - hash(`${seed}:${key(b)}`));
}

function chooseTheme(goal: LearningGoalId, reviewIds: Set<string>, candidates: PlannerCandidate[], seed: string, recentThemeTopicIds: string[][]) {
  const themes = GOAL_THEMES[goal];
  const reviewTopics = new Map<string, number>();
  candidates.filter((candidate) => reviewIds.has(candidate.contentId)).forEach((candidate) => {
    reviewTopics.set(candidate.topicId, (reviewTopics.get(candidate.topicId) ?? 0) + 1);
  });
  const score = (theme: string[]) => {
    const reviewScore = theme.reduce((sum, topic) => sum + (reviewTopics.get(topic) ?? 0) * 4, 0);
    const continuedFromYesterday = recentThemeTopicIds[0]?.some((topic) => theme.includes(topic)) ? 2 : 0;
    const repeatedTwice = recentThemeTopicIds.length >= 2 && recentThemeTopicIds.slice(0, 2).every((topics) => topics.some((topic) => theme.includes(topic))) ? 3 : 0;
    return reviewScore + continuedFromYesterday - repeatedTwice;
  };
  return stableOrder(themes, `${seed}:theme`, (theme) => theme.join("|"))
    .sort((a, b) => score(b) - score(a))[0];
}

function contentBucket(candidate: PlannerCandidate, progress: Record<string, PlannerProgressSignal>, reviewIds: Set<string>) {
  const signal = progress[candidate.contentId];
  if (!signal || signal.attempts <= 0) return "new" as const;
  if (reviewIds.has(candidate.contentId) || signal.status === "review") return "review" as const;
  if (signal.status === "learning") return "learning" as const;
  return "mastered" as const;
}

function complexity(candidate: PlannerCandidate) {
  return candidate.text.trim().split(/\s+/).length + (candidate.contentType === "sentence" ? 4 : 0);
}

function foundationPriority(candidate: PlannerCandidate) {
  const text = candidate.text.toLocaleLowerCase("en").replace(/[.,!?;:]/g, "").trim();
  const priority = FOUNDATION_LANGUAGE.findIndex((phrase) => text === phrase || text.startsWith(`${phrase} `));
  return priority < 0 ? FOUNDATION_LANGUAGE.length : priority;
}

function related(a: PlannerCandidate | undefined, b: PlannerCandidate) {
  if (!a || a.contentType === b.contentType) return false;
  const vocabulary = a.contentType === "vocabulary" ? a : b;
  const sentence = a.contentType === "sentence" ? a : b;
  const term = vocabulary.text.toLocaleLowerCase("en").replace(/[^a-z0-9' -]/g, "").trim();
  return term.length >= 3 && sentence.text.toLocaleLowerCase("en").includes(term);
}

function actualReason(bucket: LessonContentBucket, inTheme: boolean, signal?: PlannerProgressSignal, relatedContentId?: string) {
  if (signal?.recentlyRecovered) return "recently recovered content scheduled with lower urgency";
  if (signal?.repeatedFailure) return "repeatedly failed content prioritized by error intelligence";
  if (bucket === "new") return inTheme ? "unseen content in today’s theme" : "unseen content used to rebalance the lesson";
  if (bucket === "review") return inTheme ? "due for review inside today’s theme" : "due for review outside the theme";
  if (bucket === "challenge") return relatedContentId ? "supported same-level challenge linked to lesson content" : "supported same-level challenge";
  return inTheme ? "seen but not yet mastered in today’s theme" : "seen but not yet mastered";
}

function summarizeMix(slots: PlannedLessonSlot[]) {
  return slots.reduce<Record<LessonContentBucket, number>>((mix, slot) => {
    mix[slot.sourceBucket] += 1;
    return mix;
  }, { new: 0, learning: 0, review: 0, challenge: 0 });
}

function summarizeUniqueContentMix(slots: PlannedLessonSlot[]) {
  const uniqueByBucket: Record<LessonContentBucket, Set<string>> = { new: new Set(), learning: new Set(), review: new Set(), challenge: new Set() };
  slots.forEach((slot) => uniqueByBucket[slot.sourceBucket].add(slot.contentId));
  return {
    new: uniqueByBucket.new.size,
    learning: uniqueByBucket.learning.size,
    review: uniqueByBucket.review.size,
    challenge: uniqueByBucket.challenge.size,
  };
}

function foundationPlan(options: LessonPlannerOptions, candidates: PlannerCandidate[]): LessonPlannerResult {
  const seed = `${options.date}:${options.userSeed}:${options.goal}:foundation`;
  const pool = candidates.filter((candidate) => candidate.level === "A1" && FOUNDATION_TOPICS.includes(candidate.topicId));
  const selectedIds = new Set<string>();
  const choose = (type: LearningContentType, topicIds: string[]) => {
    const preferred = pool.filter((candidate) => candidate.contentType === type && topicIds.includes(candidate.topicId) && !selectedIds.has(candidate.contentId));
    const fallback = pool.filter((candidate) => candidate.contentType === type && !selectedIds.has(candidate.contentId));
    const selected = stableOrder(preferred.length ? preferred : fallback,
    `${seed}:${type}:${topicIds.join("|")}`,
    (candidate) => candidate.contentId,
    ).sort((a, b) => Number(Boolean(options.progress[a.contentId])) - Number(Boolean(options.progress[b.contentId])) || foundationPriority(a) - foundationPriority(b) || complexity(a) - complexity(b))[0];
    if (selected) selectedIds.add(selected.contentId);
    return selected;
  };
  const selected = [
    choose("vocabulary", ["daily-life"]),
    choose("vocabulary", ["family"]),
    choose("sentence", ["daily"]),
  ].filter((candidate): candidate is PlannerCandidate => Boolean(candidate));
  const slots = selected.length < 3 ? [] : FOUNDATION_CURVE.map((step) => {
    const candidate = selected[step.source];
    const unseen = !options.progress[candidate.contentId] || options.progress[candidate.contentId].attempts <= 0;
    return {
      contentId: candidate.contentId,
      sourceBucket: unseen ? "new" as const : "learning" as const,
      difficultyRole: step.role,
      stage: step.stage,
      kind: step.kind,
      reasonSelected: unseen ? "unseen foundation content with guided progression" : "familiar foundation content for confidence",
    };
  });
  return { lifecycle: options.lifecycle, themeTopicIds: FOUNDATION_TOPICS, slots, activityMix: summarizeMix(slots), uniqueContentMix: summarizeUniqueContentMix(slots) };
}

export interface LessonPlannerOptions {
  date: string;
  userSeed: string;
  level: CefrLevel;
  goal: LearningGoalId;
  lifecycle: LearnerLifecycle;
  candidates: PlannerCandidate[];
  progress: Record<string, PlannerProgressSignal>;
  reviewIds: string[];
  recentThemeTopicIds?: string[][];
}

export function planDailyLessonContent(options: LessonPlannerOptions): LessonPlannerResult {
  if (options.lifecycle === "new" || options.lifecycle === "foundation") return foundationPlan(options, options.candidates);

  const seed = `${options.date}:${options.userSeed}:${options.level}:${options.goal}`;
  const reviewIds = new Set(options.reviewIds);
  const levelCandidates = options.candidates.filter((candidate) => candidate.level === options.level);
  const candidates = levelCandidates;
  const themeTopicIds = chooseTheme(options.goal, reviewIds, candidates, seed, options.recentThemeTopicIds ?? []);
  const theme = new Set(themeTopicIds);
  const seenTypeCounts = candidates.reduce<Record<LearningContentType, number>>((counts, candidate) => {
    if (options.progress[candidate.contentId]?.attempts > 0) counts[candidate.contentType] += 1;
    return counts;
  }, { vocabulary: 0, sentence: 0 });
  const newPreferredType: LearningContentType = seenTypeCounts.vocabulary >= seenTypeCounts.sentence ? "sentence" : "vocabulary";
  const used = new Map<string, LessonContentBucket>();
  const reused = new Map<string, PlannerCandidate>();
  const exposed = new Set<string>();
  let relatedAnchor: PlannerCandidate | undefined;

  const poolFor = (bucket: LessonContentBucket) => {
    const available = candidates.filter((candidate) => !used.has(candidate.contentId));
    if (bucket === "challenge") {
      return available.filter((candidate) => {
        const signal = options.progress[candidate.contentId];
        return Boolean(signal && signal.attempts > 0 && signal.latestCorrect && !signal.repeatedFailure && !reviewIds.has(candidate.contentId));
      });
    }
    return available.filter((candidate) => contentBucket(candidate, options.progress, reviewIds) === bucket);
  };

  const rankPool = (pool: PlannerCandidate[], bucket: LessonContentBucket, preferType: LearningContentType | undefined, role: LessonDifficultyRole) => stableOrder(pool, `${seed}:${bucket}:${role}`, (candidate) => candidate.contentId).sort((a, b) => {
    const aTheme = theme.has(a.topicId) ? 0 : 1;
    const bTheme = theme.has(b.topicId) ? 0 : 1;
    if (aTheme !== bTheme) return aTheme - bTheme;
    if (bucket === "challenge") {
      const aRelated = related(relatedAnchor, a) ? 0 : 1;
      const bRelated = related(relatedAnchor, b) ? 0 : 1;
      if (aRelated !== bRelated) return aRelated - bRelated;
      const aType = preferType && a.contentType === preferType ? 0 : 1;
      const bType = preferType && b.contentType === preferType ? 0 : 1;
      if (aType !== bType) return aType - bType;
      return complexity(b) - complexity(a);
    }
    const aType = preferType && a.contentType === preferType ? 0 : 1;
    const bType = preferType && b.contentType === preferType ? 0 : 1;
    if (aType !== bType) return aType - bType;
    const aSignal = options.progress[a.contentId];
    const bSignal = options.progress[b.contentId];
    if (role === "warm-up" || role === "confidence-finish") {
      const aSuccessful = aSignal?.latestCorrect ? 0 : 1;
      const bSuccessful = bSignal?.latestCorrect ? 0 : 1;
      if (aSuccessful !== bSuccessful) return aSuccessful - bSuccessful;
      const accuracyDifference = (bSignal?.accuracy ?? 0) - (aSignal?.accuracy ?? 0);
      if (accuracyDifference !== 0) return accuracyDifference;
      return complexity(a) - complexity(b);
    }
    if (bucket === "review" || bucket === "learning") {
      const priorityDifference = (bSignal?.errorPriority ?? 0) - (aSignal?.errorPriority ?? 0);
      if (priorityDifference !== 0) return priorityDifference;
      const accuracyDifference = (aSignal?.accuracy ?? 0) - (bSignal?.accuracy ?? 0);
      if (accuracyDifference !== 0) return accuracyDifference;
      return (aSignal?.lastSeenAt ?? 0) - (bSignal?.lastSeenAt ?? 0);
    }
    return 0;
  });

  const fallbacks: Record<LessonContentBucket, LessonContentBucket[]> = {
    learning: ["learning", "review", "new"],
    review: ["review", "learning", "new"],
    new: ["new", "learning", "review"],
    challenge: ["challenge", "learning", "review", "new"],
  };

  const slots: PlannedLessonSlot[] = [];
  for (const step of ESTABLISHED_CURVE) {
    let candidate = step.reuseKey ? reused.get(step.reuseKey) : undefined;
    let actualBucket = candidate ? used.get(candidate.contentId) : undefined;
    if (!candidate) {
      for (const bucket of fallbacks[step.bucket]) {
        const preferredType = step.bucket === "new" ? newPreferredType : step.preferType;
        candidate = rankPool(poolFor(bucket), bucket, preferredType, step.role)[0];
        if (candidate) {
          actualBucket = bucket;
          used.set(candidate.contentId, bucket);
          if (step.reuseKey === "new-core" && bucket === "new") reused.set(step.reuseKey, candidate);
          if (step.reuseKey === "safe-finish" && options.progress[candidate.contentId]?.latestCorrect) reused.set(step.reuseKey, candidate);
          break;
        }
      }
    }
    if (!candidate || !actualBucket) continue;

    let kind = step.kind;
    if (actualBucket === "new" && !exposed.has(candidate.contentId)) {
      kind = "learn-card";
      exposed.add(candidate.contentId);
    } else if (actualBucket === "new" && kind === "recall") {
      kind = "reading-choice";
    }
    if (step.reuseKey === "new-core" && actualBucket === "new") relatedAnchor = candidate;
    const relatedContentId = step.bucket === "challenge" && related(relatedAnchor, candidate) ? relatedAnchor?.contentId : undefined;
    const signal = options.progress[candidate.contentId];
    const confidenceReason = step.role === "confidence-finish" && reused.get("safe-finish")?.contentId === candidate.contentId
      ? "previously correct warm-up repeated for a safe confidence finish"
      : undefined;
    slots.push({
      contentId: candidate.contentId,
      sourceBucket: actualBucket,
      difficultyRole: step.role,
      stage: step.stage,
      kind,
      reasonSelected: confidenceReason ?? actualReason(actualBucket, theme.has(candidate.topicId), signal, relatedContentId),
      relatedContentId,
    });
  }

  return { lifecycle: options.lifecycle, themeTopicIds, slots, activityMix: summarizeMix(slots), uniqueContentMix: summarizeUniqueContentMix(slots) };
}

export function inspectLessonPlan(plan: LessonPlannerResult, candidates: PlannerCandidate[] = []) {
  const content = new Map(candidates.map((candidate) => [candidate.contentId, candidate]));
  return plan.slots.map((slot, index) => {
    const candidate = content.get(slot.contentId);
    const relatedContent = slot.relatedContentId ? content.get(slot.relatedContentId) : undefined;
    return {
    order: index + 1,
    contentId: slot.contentId,
    contentType: candidate?.contentType ?? null,
    topic: candidate?.topicLabel ?? candidate?.topicId ?? null,
    cefr: candidate?.level ?? null,
    bucket: slot.sourceBucket,
    role: slot.difficultyRole,
    stage: slot.stage,
    kind: slot.kind,
    sourceText: candidate?.text ?? null,
    meaningVi: candidate?.meaningVi ?? null,
    reason: slot.reasonSelected,
    relatedContentId: slot.relatedContentId ?? null,
    relatedContentText: relatedContent?.text ?? null,
  };
  });
}
