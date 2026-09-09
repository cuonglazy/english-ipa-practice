import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("Today's Lesson V3 keeps one activity, explicit progress and beginner help", () => {
  const lesson = read("components/GuidedLesson.tsx");
  for (const marker of ["LearningTopbar", 'aria-labelledby="lesson-instruction"', "lesson-help-actions", "coachUiVi.actions.meaning", "coachUiVi.actions.hint", "coachUiVi.actions.hear", "localLearningProviders.explanation.explain"]) assert.ok(lesson.includes(marker), marker);
  assert.ok(lesson.indexOf('className="learning-actions"') < lesson.indexOf('className="lesson-help-actions"'), "primary action precedes secondary help");
});

test("lesson and Review expose gentle first error, correction and recovery states", () => {
  const lesson = read("components/GuidedLesson.tsx");
  const review = read("components/ReviewSession.tsx");
  for (const marker of ['setFeedback("wrong")', 'setFeedback("revealed")', "currentOutcome?.recovered", 'data-feedback={feedback}']) assert.ok(lesson.includes(marker), marker);
  for (const marker of ['feedback === "wrong"', 'feedback === "revealed"', "outcome?.recovered", "Bạn đã nhớ lại được"]) assert.ok(review.includes(marker), marker);
});

test("Review V3 remains a bounded guided session with useful loading and empty states", () => {
  const panel = read("components/ReviewPanel.tsx");
  const session = read("components/ReviewSession.tsx");
  assert.match(session, /getSmartReviewItems\(\)\.slice\(0, 10\)/);
  assert.match(session, /Đang chuẩn bị phần cần ôn/);
  assert.match(session, /Chưa có nội dung cần ôn/);
  assert.match(panel, /Math\.min\(10, reviewItems\.length\)/);
});

test("Practice V3 retains unresolved hydration and strict explicit scope", () => {
  const practice = read("components/PracticeLab.tsx");
  assert.ok(practice.indexOf("if (!scopeResolved) return") < practice.indexOf("if (!started && !topicSelected) return"));
  for (const marker of ["itemBelongsToTarget(item.id, learningTarget)", "savePracticeScope(scope)", 'data-practice-unresolved="true"', "PracticeFlashcard"]) assert.ok(practice.includes(marker), marker);
});

test("Flashcard V3 has one visible natural-height face and no hidden focus surface", () => {
  const card = read("components/ui/PracticeFlashcard.tsx");
  const css = read("app/learning-v3.css");
  assert.equal((card.match(/<article/g) ?? []).length, 1);
  assert.doesNotMatch(css, /\.v3-flashcard\s*\{[^}]*height\s*:/s);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});

test("Conversation V3 keeps turn bounds, correction truth and no Mastery mutation", () => {
  const conversation = read("components/ConversationPractice.tsx");
  for (const marker of ["learnerTurns >= 8", "requestInFlight.current", "result.improvedPhrase.trim() !== message", "Chưa có góp ý sửa câu", "useLearningViewport", "aria-relevant=\"additions text\""]) assert.ok(conversation.includes(marker), marker);
  for (const forbidden of ["addPracticeResult", "saveLearningSessionHistory", "saveDailyLessonSession", "saveReviewSession"]) assert.ok(!conversation.includes(forbidden), forbidden);
});

test("Quick Translate V3 remains explicit and closing cannot mutate lessons", () => {
  const lookup = read("components/QuickTranslate.tsx");
  assert.ok(lookup.indexOf("lookupProvider.lookup") > lookup.indexOf("async function submit"));
  assert.ok(lookup.indexOf("translationProvider.translate") > lookup.indexOf("async function submit"));
  assert.match(lookup, /onCancel=\{onClose\}/);
  assert.match(lookup, /onClose=\{onClose\}/);
  assert.doesNotMatch(lookup, /saveDailyLessonSession|saveReviewSession|addPracticeResult/);
});

test("selection lookup clamps against visual viewport and keeps keyboard access", () => {
  const source = read("components/ui/selectionPosition.ts");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiledModule = { exports: {} };
  new Function("require", "module", "exports", code)(createRequire(import.meta.url), compiledModule, compiledModule.exports);
  const { selectionPosition } = compiledModule.exports;
  assert.deepEqual(selectionPosition(-200, 999, { width: 375, height: 812 }), { x: 46, y: 760 });
  assert.deepEqual(selectionPosition(200, 400, { width: 375, height: 812 }), { x: 200, y: 400 });
  const component = read("components/SelectionLookup.tsx");
  assert.match(component, /aria-keyshortcuts="Alt\+Enter"/);
  assert.match(component, /document\.addEventListener\("dragstart"/);
});

test("Part B CSS reuses Part A tokens across breakpoints and reduced motion", () => {
  const css = read("app/learning-v3.css");
  for (const marker of ["var(--content-width)", "var(--color-surface)", "max-width: 767px", "max-height: 500px", "env(safe-area-inset-bottom)", "prefers-reduced-motion", "--learning-viewport-height"]) assert.ok(css.includes(marker), marker);
  assert.match(read("app/layout.tsx"), /import "\.\/learning-v3\.css"/);
});
