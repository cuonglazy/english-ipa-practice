import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const contractSource = readFileSync(new URL("../lib/learning/contract.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(contractSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const {
  contentSkillForScope,
  itemBelongsToTarget,
  modalityForScope,
  resolveLearnerLifecycle,
} = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("Case A: new learners enter a foundation lifecycle", () => {
  assert.equal(resolveLearnerLifecycle(0, 0), "new");
  assert.equal(resolveLearnerLifecycle(4, 7), "foundation");

  const lesson = readFileSync(new URL("../lib/learning/dailyLesson.ts", import.meta.url), "utf8");
  assert.ok(lesson.includes("planDailyLessonContent"), "Daily Lesson must delegate selection and ordering to the planner.");
  assert.ok(lesson.includes("reasonSelected"), "Planner explainability metadata must reach the generated activity.");
});

test("Case H: self-directed Vocabulary scope stays Vocabulary across practice modes", () => {
  const scope = { target: "vocabulary", topic: "daily-life" };
  assert.equal(contentSkillForScope(scope), "vocabulary");
  for (const mode of ["flashcards", "matching", "spelling", "quiz", "listening", "speaking"]) {
    assert.equal(modalityForScope(scope, mode), mode);
    assert.equal(contentSkillForScope(scope), "vocabulary");
  }
  assert.equal(itemBelongsToTarget("vocab-daily-life-0001", scope.target), true);
  assert.equal(itemBelongsToTarget("sentence-daily-0001", scope.target), false);
});

test("Cases C and D: Vocabulary listening/speaking use the selected Vocabulary source", () => {
  const scope = { target: "vocabulary", topic: "family" };
  assert.equal(modalityForScope(scope, "listening"), "listening");
  assert.equal(modalityForScope(scope, "speaking"), "speaking");
  assert.equal(contentSkillForScope(scope), "vocabulary");
});

test("Case E: standalone Speaking is a distinct primary learning target", () => {
  const scope = { target: "skill", topic: "daily", skill: "speaking" };
  assert.equal(contentSkillForScope(scope), "speaking");
  assert.equal(modalityForScope(scope, "flashcards"), "speaking");
  assert.equal(itemBelongsToTarget("vocab-family-0001", scope.target), true);
  assert.equal(itemBelongsToTarget("sentence-daily-0001", scope.target), true);
});

test("Practice UI persists and displays the active scope", () => {
  const lab = readFileSync(new URL("../components/PracticeLab.tsx", import.meta.url), "utf8");
  const storage = readFileSync(new URL("../lib/storage.ts", import.meta.url), "utf8");
  for (const marker of ["learningTarget", "contentSkillForScope", "modalityForScope", "itemBelongsToTarget", "Active scope", "savePracticeScope"]) {
    assert.ok(lab.includes(marker), `Missing practice scope contract: ${marker}`);
  }
  assert.ok(storage.includes("evolve.practiceScope.v1"), "Practice scope must survive navigation and refresh.");
});
