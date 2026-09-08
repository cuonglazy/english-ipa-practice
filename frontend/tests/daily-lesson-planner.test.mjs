import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../lib/learning/lessonPlanner.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { ADAPTIVE_LESSON_MIX, inspectLessonPlan, planDailyLessonContent } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const candidate = (contentId, contentType, topicId, text, level = "A1") => ({ contentId, contentType, topicId, text, level });
const signal = (status, accuracy, latestCorrect = status !== "review", lastSeenAt = 1) => ({ attempts: 5, accuracy, latestCorrect, lastSeenAt, status });

const foundationCandidates = [
  candidate("vocab-daily-life-1", "vocabulary", "daily-life", "hello"),
  candidate("vocab-family-1", "vocabulary", "family", "mother"),
  candidate("vocab-daily-life-2", "vocabulary", "daily-life", "good morning"),
  candidate("sentence-daily-1", "sentence", "daily", "Good morning."),
  candidate("sentence-wh-question-1", "sentence", "wh-question", "Where do you live?"),
];

const establishedCandidates = [
  candidate("learn-easy", "vocabulary", "daily-life", "hello"),
  candidate("learn-medium", "sentence", "daily", "I go home after work."),
  candidate("learn-weak", "vocabulary", "daily-life", "household routine"),
  candidate("learn-context", "sentence", "daily", "We usually have dinner at home."),
  candidate("learn-extra", "vocabulary", "daily-life", "neighbourhood"),
  candidate("review-theme-1", "sentence", "daily", "How was your day?"),
  candidate("review-theme-2", "vocabulary", "daily-life", "get ready"),
  candidate("review-outside", "sentence", "technology", "The server needs an update."),
  candidate("new-core", "vocabulary", "daily-life", "walk"),
  candidate("new-extra", "sentence", "daily", "They meet after lunch."),
  candidate("challenge-related", "sentence", "daily", "I walk home whenever the weather is pleasant."),
  candidate("challenge-other", "sentence", "daily", "Before dinner, we prepare everything together."),
];

const establishedProgress = {
  "learn-easy": signal("learning", 0.95, true, 8),
  "learn-medium": signal("learning", 0.72, true, 5),
  "learn-weak": signal("learning", 0.55, true, 2),
  "learn-context": signal("learning", 0.68, true, 4),
  "learn-extra": signal("learning", 0.82, true, 7),
  "review-theme-1": signal("review", 0.3, false, 1),
  "review-theme-2": signal("review", 0.45, false, 2),
  "review-outside": signal("review", 0.2, false, 1),
  "challenge-related": signal("mastered", 1, true, 9),
  "challenge-other": signal("mastered", 1, true, 9),
};

function plan(overrides = {}) {
  return planDailyLessonContent({
    date: "2026-09-05",
    userSeed: "learner-1",
    level: "A1",
    goal: "foundation",
    lifecycle: "adaptive-ready",
    candidates: establishedCandidates,
    progress: establishedProgress,
    reviewIds: ["review-theme-1", "review-theme-2", "review-outside"],
    ...overrides,
  });
}

test("Case A: a brand-new learner receives scaffolded foundation content", () => {
  const result = planDailyLessonContent({ date: "2026-09-05", userSeed: "new-1", level: "B2", goal: "academic", lifecycle: "new", candidates: foundationCandidates, progress: {}, reviewIds: [] });
  assert.equal(result.slots.length, 10);
  assert.equal(result.activityMix.new, 10);
  assert.equal(result.uniqueContentMix.new, 3);
  assert.deepEqual(result.themeTopicIds, ["daily-life", "family", "daily"]);
  assert.equal(result.slots[0].kind, "learn-card");
  assert.equal(result.slots[0].difficultyRole, "exposure");
  assert.equal(result.slots.some((slot) => slot.contentId.includes("wh-question")), false);
  assert.deepEqual(new Set(result.slots.map((slot) => slot.contentId)), new Set(["vocab-daily-life-1", "vocab-family-1", "sentence-daily-1"]));

  for (const contentId of new Set(result.slots.map((slot) => slot.contentId))) {
    const first = result.slots.find((slot) => slot.contentId === contentId);
    assert.equal(first?.kind, "learn-card", `${contentId} must be exposed before testing.`);
  }
});

test("Case B: an established lesson represents review, learning, new and challenge without cross-bucket duplication", () => {
  const result = plan();
  assert.equal(result.slots.length, 10);
  assert.deepEqual(result.activityMix, ADAPTIVE_LESSON_MIX);
  const bucketsByContent = new Map();
  for (const slot of result.slots) {
    const existing = bucketsByContent.get(slot.contentId);
    if (existing) assert.equal(existing, slot.sourceBucket, `${slot.contentId} leaked across planner buckets.`);
    bucketsByContent.set(slot.contentId, slot.sourceBucket);
  }
  assert.equal(new Set(result.slots.map((slot) => slot.contentId)).size, 7, "Only intentional teach-before-test and confidence-finish items should repeat.");
});

test("Case C: no-review state rebalances without pulling an irrelevant topic", () => {
  const noReviewProgress = Object.fromEntries(Object.entries(establishedProgress).filter(([id]) => !id.startsWith("review")));
  const result = plan({
    candidates: establishedCandidates.filter((item) => !item.contentId.startsWith("review")),
    progress: noReviewProgress,
    reviewIds: [],
  });
  assert.equal(result.activityMix.review, 0);
  assert.equal(result.slots.length, 10);
  assert.equal(result.slots.some((slot) => slot.reasonSelected.includes("outside the theme")), false);
});

test("Case D: the selected theme remains dominant even with an outside review item", () => {
  const result = plan();
  const theme = new Set(result.themeTopicIds);
  const topicById = new Map(establishedCandidates.map((item) => [item.contentId, item.topicId]));
  const coherent = result.slots.filter((slot) => theme.has(topicById.get(slot.contentId))).length;
  assert.ok(coherent >= 7, `Expected at least 7 coherent activities, received ${coherent}.`);
});

test("Case E: the curve starts safely, delays challenge and ends with confidence", () => {
  const result = plan();
  assert.equal(result.slots[0].difficultyRole, "warm-up");
  assert.notEqual(result.slots[0].sourceBucket, "challenge");
  assert.ok(result.slots.findIndex((slot) => slot.difficultyRole === "challenge") > 0);
  assert.equal(result.slots.at(-1).difficultyRole, "confidence-finish");
  assert.equal(result.slots.at(-1).contentId, result.slots[0].contentId, "The safe warm-up should return as the confidence finish.");
  assert.ok(result.slots.at(-1).reasonSelected.includes("safe confidence finish"));
  const newItemFirstSeen = new Set();
  for (const slot of result.slots.filter((item) => item.sourceBucket === "new")) {
    if (!newItemFirstSeen.has(slot.contentId)) assert.equal(slot.kind, "learn-card");
    newItemFirstSeen.add(slot.contentId);
  }
});

test("Cases F and G: planning is stable until meaningful learning state changes", () => {
  assert.equal(source.includes("Math.random"), false, "Core planning must not depend on Math.random.");
  const first = plan();
  assert.deepEqual(inspectLessonPlan(plan()), inspectLessonPlan(first));
  const changedProgress = { ...establishedProgress, "learn-easy": signal("review", 0.6, false, 20) };
  const changed = plan({ progress: changedProgress, reviewIds: [...first.slots.filter((slot) => slot.sourceBucket === "review").map((slot) => slot.contentId), "learn-easy"] });
  assert.notDeepEqual(inspectLessonPlan(changed), inspectLessonPlan(first));
});

test("content rotation mixes Vocabulary and Sentence while preserving explainability", () => {
  const result = plan();
  const typeById = new Map(establishedCandidates.map((item) => [item.contentId, item.contentType]));
  assert.deepEqual(new Set(result.slots.map((slot) => typeById.get(slot.contentId))), new Set(["vocabulary", "sentence"]));
  assert.ok(result.slots.every((slot) => slot.reasonSelected.length > 0));
  assert.ok(result.slots.some((slot) => slot.relatedContentId === "new-core"), "A real text match should create a safe vocabulary-to-sentence dependency.");
});

test("error intelligence raises a repeated item inside the planner without changing the lesson mix", () => {
  const progress = {
    ...establishedProgress,
    "learn-medium": { ...establishedProgress["learn-medium"], errorPriority: 12, repeatedFailure: true },
  };
  const result = plan({ progress });
  const selected = result.slots.find((slot) => slot.contentId === "learn-medium");
  assert.ok(selected, "The repeated same-theme error should remain eligible for a measured retry.");
  assert.ok(selected.reasonSelected.includes("repeatedly failed"));
  assert.deepEqual(result.activityMix, ADAPTIVE_LESSON_MIX);
});

test("recent themes are a soft continuity signal and rotate after two consecutive lessons", () => {
  const continued = plan({ reviewIds: [], recentThemeTopicIds: [["family", "wh-question"]] });
  assert.ok(continued.themeTopicIds.includes("family"), "Yesterday's useful theme should influence today's lesson.");

  const rotated = plan({ reviewIds: [], recentThemeTopicIds: [["family", "wh-question"], ["family", "wh-question"]] });
  assert.ok(rotated.themeTopicIds.includes("daily-life"), "Two consecutive themes should receive a small rotation penalty, not permanent lock-in.");
});

test("the inspector exposes semantic content instead of planner IDs alone", () => {
  const readableCandidates = establishedCandidates.map((item) => ({ ...item, topicLabel: "Daily Life", meaningVi: `Nghĩa của ${item.text}` }));
  const inspected = inspectLessonPlan(plan(), readableCandidates);
  assert.equal(inspected[0].contentType, "vocabulary");
  assert.equal(inspected[0].topic, "Daily Life");
  assert.ok(inspected[0].sourceText);
  assert.ok(inspected[0].meaningVi);
  assert.ok(inspected[0].reason);
  assert.ok("relatedContentText" in inspected[0]);
});

test("an active Daily Lesson keeps its planner snapshot for reliable resume", () => {
  const storage = readFileSync(new URL("../lib/storage.ts", import.meta.url), "utf8");
  const player = readFileSync(new URL("../components/GuidedLesson.tsx", import.meta.url), "utf8");
  assert.ok(storage.includes("planSnapshot?: DailyLessonPlan"));
  assert.ok(player.includes("saved?.planSnapshot ?? await localLearningProviders.lessonPlanner.build"));
});
