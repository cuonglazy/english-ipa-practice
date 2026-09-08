import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../lib/learning/mastery.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { deriveMasteryStatus } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("mastery starts in learning", () => {
  assert.equal(deriveMasteryStatus(), "learning");
  assert.equal(deriveMasteryStatus({ attempts: 2, correct: 2, lastSeenAt: 2, lastCorrectAt: 2 }), "learning");
});

test("the latest wrong answer always returns content to review", () => {
  assert.equal(deriveMasteryStatus({ attempts: 5, correct: 4, lastSeenAt: 5, lastCorrectAt: 4 }), "review");
});

test("three attempts, at least 80 percent, and latest correct becomes mastered", () => {
  assert.equal(deriveMasteryStatus({ attempts: 3, correct: 3, lastSeenAt: 3, lastCorrectAt: 3 }), "mastered");
  assert.equal(deriveMasteryStatus({ attempts: 5, correct: 4, lastSeenAt: 5, lastCorrectAt: 5 }), "mastered");
});
