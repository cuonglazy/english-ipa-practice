import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const cache = new Map();
function compiledUrl(path) {
  const url = new URL(path, root);
  if (cache.has(url.href)) return cache.get(url.href);
  let code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  code = code.replace(/from "(\.\.?\/[^"\n]+)"/g, (_match, dependency) => `from "${compiledUrl(new URL(/\.[cm]?[jt]s$/.test(dependency) ? dependency : `${dependency}.ts`, url).href)}"`);
  const result = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  cache.set(url.href, result);
  return result;
}

const core = await import(compiledUrl("lib/lookup/core.ts"));
const { AiGatewayError, remoteTranslationProvider } = await import(compiledUrl("lib/learning/aiClient.ts"));

test("Part C keeps the 80-character dictionary boundary consistent before any provider call", () => {
  assert.equal(core.MAX_DICTIONARY_WORD_LENGTH, 80);
  assert.equal(core.isEnglishWord("a".repeat(80)), true);
  assert.equal(core.isEnglishWord("a".repeat(81)), false);
  const lookup = read("components/QuickTranslate.tsx");
  assert.match(lookup, /text\.length > MAX_DICTIONARY_WORD_LENGTH/);
  assert.ok(lookup.indexOf("text.length > MAX_DICTIONARY_WORD_LENGTH") < lookup.indexOf("inFlight.current = true"));
});

test("translation client classifies rate, timeout, invalid, malformed and network failures without leaking payloads", async () => {
  const previousFetch = globalThis.fetch;
  const previousWindow = globalThis.window;
  globalThis.window = { setTimeout, clearTimeout };
  const request = { operation: "translation", text: "Xin chào", sourceLanguage: "vi", targetLanguage: "en" };
  try {
    for (const [status, body, expected] of [
      [429, { error: "AI_RATE_LIMITED", private: "quota detail" }, "AI_RATE_LIMITED"],
      [504, { error: "AI_TIMEOUT" }, "AI_TIMEOUT"],
      [400, { error: "INVALID_REQUEST" }, "INVALID_REQUEST"],
      [502, "not-json", "AI_UNAVAILABLE"],
    ]) {
      globalThis.fetch = async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
      await assert.rejects(remoteTranslationProvider.translate(request), (error) => error instanceof AiGatewayError && error.code === expected && !error.message.includes("quota detail"));
    }
    globalThis.fetch = async () => new Response(JSON.stringify({ translation: 42 }));
    await assert.rejects(remoteTranslationProvider.translate(request), (error) => error instanceof AiGatewayError && error.code === "AI_INVALID_RESPONSE");
    globalThis.fetch = async () => { throw new TypeError("network private detail"); };
    await assert.rejects(remoteTranslationProvider.translate(request), (error) => error instanceof AiGatewayError && error.code === "AI_UNAVAILABLE" && !error.message.includes("private detail"));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
  }
});

test("Quick Translate uses exact safe dictionary errors and never labels unrelated translation failures as quota", () => {
  const lookup = read("components/QuickTranslate.tsx");
  assert.match(lookup, /Không tìm thấy từ này\./);
  assert.match(lookup, /Từ điển tạm thời không khả dụng\. Hãy thử lại sau\./);
  assert.match(lookup, /error instanceof AiGatewayError && error\.code === "AI_RATE_LIMITED"/);
  assert.match(lookup, /finally \{ inFlight\.current = false; setLoading\(false\); \}/);
  assert.doesNotMatch(lookup, /chưa khả dụng hoặc đã hết lượt/);
});

test("all learner-facing speech remains centralized and explicitly language-labeled", () => {
  const componentFiles = readdirSync(new URL("components/", root), { recursive: true }).filter((name) => name.endsWith(".tsx"));
  for (const name of componentFiles) {
    if (name === "SpeechButton.tsx") continue;
    assert.equal(/speechSynthesis|SpeechSynthesisUtterance|\.getVoices\(|voiceschanged/.test(read(`components/${name}`)), false, `Scattered browser TTS in ${name}`);
  }
  const surfaces = ["GuidedLesson.tsx", "ReviewSession.tsx", "PracticeLab.tsx", "IpaLab.tsx", "ConversationPractice.tsx", "QuickTranslate.tsx", "ui/PracticeFlashcard.tsx"];
  for (const surface of surfaces) assert.match(read(`components/${surface}`), /<SpeechButton/, `Missing centralized speech on ${surface}`);
});

test("Part C responsive and accessibility safeguards cover small screens, keyboards and motion", () => {
  const css = `${read("app/ui-v3.css")}\n${read("app/learning-v3.css")}`;
  for (const marker of ["env(safe-area-inset-bottom)", "--learning-keyboard-inset", "max-height: 500px", "max-width: 767px", "min-width: 768px", "prefers-reduced-motion", "overflow-wrap: anywhere", "min-height: 44px"]) assert.ok(css.includes(marker), marker);
  const lookup = read("components/QuickTranslate.tsx");
  assert.match(lookup, /<dialog/);
  assert.match(lookup, /onCancel=\{onClose\}/);
  assert.match(lookup, /aria-labelledby="lookup-title"/);
});
