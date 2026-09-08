import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function compileModule(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
}

const masterySource = readFileSync(new URL("../lib/learning/mastery.ts", import.meta.url), "utf8");
const errorSource = readFileSync(new URL("../lib/learning/errorIntelligence.ts", import.meta.url), "utf8")
  .replace(/^import \{ deriveMasteryStatus \} from "\.\/mastery";\r?\n/m, "");
const historySource = readFileSync(new URL("../lib/learning/learningHistory.ts", import.meta.url), "utf8");
const coachSource = readFileSync(new URL("../lib/learning/coachCopy.ts", import.meta.url), "utf8");
const dailyLessonSource = readFileSync(new URL("../lib/learning/dailyLesson.ts", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "");
const { buildErrorIntelligence } = await compileModule(`${masterySource}\n${errorSource}`);
const {
  appendLearningSessionHistory,
  createEmptyLearningHistoryStore,
  createLearningSessionHistory,
  LEARNING_HISTORY_RECENT_LIMIT,
} = await compileModule(historySource);
const { personalizedCoachCopy } = await compileModule(coachSource);
const { resolveSessionActivities } = await compileModule(dailyLessonSource);

const now = Date.UTC(2026, 8, 5, 8);
const result = (id, contentId, correct, createdAt, sessionId, extra = {}) => ({
  id,
  contentId,
  skill: "vocabulary",
  topic: "daily-life",
  prompt: contentId,
  userAnswer: correct ? "right" : "wrong",
  correctAnswer: "right",
  correct,
  points: correct ? 100 : 0,
  createdAt,
  lessonSessionId: sessionId,
  ...extra,
});

function historyRecord(id, completedAt = now) {
  return {
    schemaVersion: 1,
    id,
    sessionId: id,
    lessonId: "daily-2026-09-05-A1-foundation",
    date: new Date(completedAt).toISOString().slice(0, 10),
    completedAt,
    durationSeconds: 420,
    theme: "Daily Life",
    topicIds: ["daily-life"],
    learnerState: "learning",
    activityCount: 10,
    uniqueContentCount: 3,
    contentIds: ["a", "b", "c"],
    newContentIds: ["a", "b", "c"],
    reviewContentIds: [],
    weakContentIds: [],
    mistakeContentIds: [],
    recoveredContentIds: [],
    failedRecoveryContentIds: [],
    strengthenedContentIds: ["a", "b", "c"],
    activityKinds: ["learn-card", "reading-choice"],
    correctActivities: 10,
  };
}

test("Case A: session history distinguishes ten activities from three unique new items", () => {
  const activities = Array.from({ length: 10 }, (_, index) => ({
    id: `activity-${index}`,
    contentId: ["new-a", "new-b", "new-c"][index % 3],
    sourceBucket: "new",
    topicId: "daily-life",
    kind: index < 3 ? "learn-card" : "reading-choice",
  }));
  const plan = { id: "daily-test", date: "2026-09-05", focus: "Daily Life", lifecycle: "new", activities };
  const outcomes = Object.fromEntries(activities.map((activity) => [activity.id, { activityId: activity.id, correct: true, attempts: 1, recovered: false }]));
  const session = { lessonId: plan.id, date: plan.date, activityIndex: 9, outcomes, activityOrder: activities.map((item) => item.id), recoveries: {}, startedAt: now - 420_000, sessionId: "session-a" };
  const summary = { correctActivities: 10, totalActivities: 10, durationSeconds: 420, strengthenedContentIds: ["new-a", "new-b", "new-c"], recoveredContentIds: [], topicLabels: ["Daily Life"] };
  const history = createLearningSessionHistory(plan, session, summary, now, activities);
  assert.equal(history.activityCount, 10);
  assert.equal(history.uniqueContentCount, 3);
  assert.equal(history.newContentIds.length, 3);
});

test("Case B: confidence finish reuses demonstrated safe content and skips a challenge", () => {
  const activity = (id, contentId, difficultyRole) => ({
    id,
    contentId,
    difficultyRole,
    stage: difficultyRole === "confidence-finish" ? "remember" : "use",
    kind: "reading-choice",
    contentType: "vocabulary",
    topicId: "daily-life",
    topicLabel: "Daily Life",
    title: contentId,
    answer: contentId,
    acceptedAnswers: [contentId],
    meaning: `meaning-${contentId}`,
    ipa: "",
    explanation: "",
    hint: "",
    choices: [`meaning-${contentId}`],
    isReview: false,
    isNew: false,
    sourceBucket: "learning",
    reasonSelected: "test",
  });
  const plan = {
    activities: [activity("easy", "safe-content", "warm-up"), activity("hard", "hard-content", "challenge"), activity("finish", "fallback-content", "confidence-finish")],
  };
  const session = {
    activityOrder: ["easy", "hard", "finish"],
    outcomes: {
      easy: { activityId: "easy", correct: true, attempts: 1, recovered: false, assessed: true },
      hard: { activityId: "hard", correct: true, attempts: 1, recovered: false, assessed: true },
    },
    recoveries: {},
  };
  const resolved = resolveSessionActivities(plan, session);
  assert.equal(resolved.at(-1).contentId, "safe-content");
  assert.ok(resolved.at(-1).reasonSelected.includes("answered successfully"));

  const recoveryPlan = { activities: [activity("failed", "recovered-content", "application"), activity("finish", "fallback-content", "confidence-finish")] };
  const recoverySession = {
    activityOrder: ["failed", "recovery-recovered-content", "finish"],
    outcomes: {
      failed: { activityId: "failed", correct: false, attempts: 2, recovered: false, assessed: true, revealed: true },
      "recovery-recovered-content": { activityId: "recovery-recovered-content", correct: true, attempts: 1, recovered: true, assessed: true },
    },
    recoveries: {
      "recovery-recovered-content": { id: "recovery-recovered-content", sourceActivityId: "failed", contentId: "recovered-content", status: "recovered" },
    },
  };
  const recoveredFinish = resolveSessionActivities(recoveryPlan, recoverySession).at(-1);
  assert.equal(recoveredFinish.contentId, "recovered-content");
  assert.ok(recoveredFinish.reasonSelected.includes("recovered successfully"));
});

test("Case C: repeated failures across sessions receive higher explainable urgency", () => {
  const attempts = [
    result("a-1", "recurring", false, now - 4_000, "lesson-1", { attemptNumber: 1 }),
    result("a-2", "recurring", false, now - 3_000, "lesson-2", { attemptNumber: 2, errorSignal: "unknown", supportUsed: ["unknown"] }),
    result("b-1", "once", false, now - 2_000, "lesson-2", { attemptNumber: 1 }),
  ];
  const progress = {
    recurring: { contentId: "recurring", attempts: 2, correct: 0, wrong: 2, lastSeenAt: now - 3_000, latestCorrect: false },
    once: { contentId: "once", attempts: 1, correct: 0, wrong: 1, lastSeenAt: now - 2_000, latestCorrect: false },
  };
  const snapshot = buildErrorIntelligence(attempts, progress, now);
  assert.equal(snapshot.byContent.recurring.recurring, true);
  assert.equal(snapshot.byContent.recurring.failureSessionCount, 2);
  assert.equal(snapshot.byContent.recurring.firstAttemptIncorrectCount, 1);
  assert.equal(snapshot.byContent.recurring.secondAttemptIncorrectCount, 1);
  assert.ok(snapshot.byContent.recurring.priority > snapshot.byContent.once.priority);
  assert.ok(snapshot.byContent.recurring.reasons.some((reason) => reason.includes("repeated")));
});

test("Case D: a real recovery reduces urgency and is preserved in compact history", () => {
  const failed = result("f-1", "recover-me", false, now - 3_000, "lesson-1");
  const before = buildErrorIntelligence([failed], {
    "recover-me": { contentId: "recover-me", attempts: 1, correct: 0, wrong: 1, lastSeenAt: now - 3_000, latestCorrect: false },
  }, now);
  const recovered = result("f-2", "recover-me", true, now - 1_000, "lesson-1", { recovered: true, recoveryOf: "recovery-recover-me", supportUsed: ["explanation"] });
  const after = buildErrorIntelligence([failed, recovered], {
    "recover-me": { contentId: "recover-me", attempts: 2, correct: 1, wrong: 1, lastSeenAt: now - 1_000, lastCorrectAt: now - 1_000, latestCorrect: true },
  }, now);
  assert.equal(after.byContent["recover-me"].recentlyRecovered, true);
  assert.equal(after.byContent["recover-me"].successfulRecallAfterFailure, true);
  assert.equal(after.byContent["recover-me"].correctedAfterExplanationCount, 1);
  assert.ok(after.byContent["recover-me"].priority < before.byContent["recover-me"].priority);

  const record = historyRecord("recovered-session");
  record.recoveredContentIds = ["recover-me"];
  let store = createEmptyLearningHistoryStore();
  ({ history: store } = appendLearningSessionHistory(store, record));
  assert.deepEqual(store.recent[0].recoveredContentIds, ["recover-me"]);
});

test("Case E: Coach completion counts are grounded in the supplied local context", () => {
  const context = { level: "A1", learnerState: "learning", reviewDueCount: 0, recurringErrorCount: 0, recoveredRecentlyCount: 0, recentLearningDays: 1, plannerReasons: [] };
  const supported = personalizedCoachCopy("completion", context, { recoveredCount: 2, strengthenedCount: 4 });
  const unsupported = personalizedCoachCopy("completion", context, { recoveredCount: 0, strengthenedCount: 0 });
  assert.match(supported, /2/);
  assert.doesNotMatch(unsupported, /2 lỗi/);
});

test("Case G: lesson history completion is idempotent and compacts old sessions", () => {
  let store = createEmptyLearningHistoryStore();
  const first = historyRecord("same-session");
  let update = appendLearningSessionHistory(store, first);
  assert.equal(update.inserted, true);
  store = update.history;
  update = appendLearningSessionHistory(store, first);
  assert.equal(update.inserted, false);
  assert.equal(update.history.recent.length, 1);

  for (let index = 0; index <= LEARNING_HISTORY_RECENT_LIMIT; index += 1) {
    ({ history: store } = appendLearningSessionHistory(store, historyRecord(`session-${index}`, now - index * 1_000)));
  }
  assert.equal(store.recent.length, LEARNING_HISTORY_RECENT_LIMIT);
  assert.ok(store.archive.sessionCount >= 2);
});

test("Cases B, G, H and I: confidence, completion, resume and stale-session contracts stay explicit", () => {
  const lesson = readFileSync(new URL("../lib/learning/dailyLesson.ts", import.meta.url), "utf8");
  const storage = readFileSync(new URL("../lib/storage.ts", import.meta.url), "utf8");
  const player = readFileSync(new URL("../components/GuidedLesson.tsx", import.meta.url), "utf8");
  for (const contract of ["safeFinishSource", "outcome?.correct", 'difficultyRole: "confidence-finish"', "recovered successfully earlier"]) assert.ok(lesson.includes(contract), `Missing safe finish contract: ${contract}`);
  for (const contract of ["schemaVersion: 2", "sessionId:", "planSnapshot: plan", "activityOrder", "recoveries"]) assert.ok(lesson.includes(contract), `Missing resume contract: ${contract}`);
  assert.ok(storage.includes("an unfinished older plan remains untouched"));
  assert.ok(storage.includes('${DAILY_LESSON_PREFIX}:${user?.id ?? "guest"}:${date}'));
  assert.ok(player.includes("if (completedAt && !session.completedAt)"));
  assert.ok(player.includes("saveLearningSessionHistory(createLearningSessionHistory"));
  assert.ok(storage.includes("results.some((item) => item.id === result.id)"), "Attempt writes need deterministic duplicate protection.");
});

test("Cases J and K: adaptive continuity stays local and cannot change explicit practice scope", () => {
  const practice = readFileSync(new URL("../components/PracticeLab.tsx", import.meta.url), "utf8");
  const providers = readFileSync(new URL("../lib/learning/providers.ts", import.meta.url), "utf8");
  for (const contract of ["Active scope", "Learning target", "savePracticeScope", "selectedSkill", "selectedTopic"]) assert.ok(practice.includes(contract), `Missing self-directed scope guard: ${contract}`);
  for (const provider of ["LessonPlannerProvider", "CoachProvider", "FeedbackProvider", "ExplanationProvider", "ConversationProvider", "localLearningProviders"]) assert.ok(providers.includes(provider), `Missing provider boundary: ${provider}`);
  assert.ok(providers.includes("available: false"), "Conversation must explicitly report unavailable before Phase 6.");
  assert.equal(/\bfetch\s*\(|axios|generativelanguage|@google\/genai/i.test(providers), false, "Local Phase 5 providers must not introduce a remote AI dependency.");
});
