import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = dirname(fileURLToPath(import.meta.url));
const plannerSource = readFileSync(join(root, "../lib/learning/lessonPlanner.ts"), "utf8");
const compiled = ts.transpileModule(plannerSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { inspectLessonPlan, planDailyLessonContent } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const topicLabels = { "daily-life": "Daily Life", family: "Family", daily: "Daily Conversations", "wh-question": "WH Questions", conditional: "Conditional", wish: "Wish", travel: "Travel", food: "Food", jobs: "Jobs", education: "Education", technology: "Technology", health: "Health", nature: "Nature", dreams: "Dreams", hobbies: "Hobbies" };

function loadCandidates(contentType) {
  const directory = join(root, `../data/v2/${contentType}`);
  return readdirSync(directory).filter((file) => file.endsWith(".json")).flatMap((file) => {
    const dataset = JSON.parse(readFileSync(join(directory, file), "utf8"));
    return dataset.items.filter((item) => item.status === "published").map((item) => ({
      contentId: item.id,
      contentType: dataset.contentType,
      topicId: dataset.topicId,
      level: item.cefr,
      text: dataset.contentType === "vocabulary" ? item.term : item.text,
      topicLabel: topicLabels[dataset.topicId] ?? dataset.topicId,
      meaningVi: item.meaningVi,
    }));
  });
}

const candidates = [...loadCandidates("vocabulary"), ...loadCandidates("sentences")];
const a1 = candidates.filter((item) => item.level === "A1");
const establishedIds = a1.filter((item) => ["daily-life", "daily", "family", "wh-question"].includes(item.topicId)).slice(0, 48);
const progress = Object.fromEntries(establishedIds.map((item, index) => [item.contentId, {
  attempts: 4,
  accuracy: index % 4 === 0 ? 0.75 : 1,
  latestCorrect: true,
  lastSeenAt: index + 1,
  status: index % 5 === 0 ? "mastered" : "learning",
}]));
const reviewIds = establishedIds.filter((_, index) => index % 6 === 1).slice(0, 8).map((item) => item.contentId);
const reviewProgress = Object.fromEntries(Object.entries(progress).map(([contentId, value]) => [contentId, { ...value }]));
reviewIds.forEach((contentId, index) => {
  reviewProgress[contentId] = { attempts: 4, accuracy: 0.5, latestCorrect: false, lastSeenAt: index + 1, status: "review" };
});

const base = { date: "2026-09-05", userSeed: "planner-inspection", level: "A1", goal: "foundation", candidates };
const scenarios = {
  new: planDailyLessonContent({ ...base, lifecycle: "new", progress: {}, reviewIds: [] }),
  established: planDailyLessonContent({ ...base, lifecycle: "learning", progress, reviewIds: [] }),
  reviewHeavy: planDailyLessonContent({ ...base, lifecycle: "adaptive-ready", progress: reviewProgress, reviewIds }),
};

for (const [name, plan] of Object.entries(scenarios)) {
  console.log(JSON.stringify({ scenario: name, themeTopicIds: plan.themeTopicIds, activityMix: plan.activityMix, uniqueContentMix: plan.uniqueContentMix, activities: inspectLessonPlan(plan, candidates) }, null, 2));
}
