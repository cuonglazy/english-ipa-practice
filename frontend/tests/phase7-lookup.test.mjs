import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";
import aiHandler, { config } from "../netlify/functions/ai.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const modules = new Map();
function compiledUrl(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  if (modules.has(url.href)) return modules.get(url.href);
  let code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  code = code.replace(/from "(\.\.?\/[^"\n]+)"/g, (_match, dependency) => `from "${compiledUrl(new URL(/\.[cm]?[jt]s$/.test(dependency) ? dependency : `${dependency}.ts`, url).href)}"`);
  const result = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  modules.set(url.href, result);
  return result;
}
const core = await import(compiledUrl("../lib/lookup/core.ts"));
const { createDictionaryProvider } = await import(compiledUrl("../lib/lookup/dictionary.ts"));
const { parseDictionaryResponse } = await import("../lib/lookup/dictionaryPayload.mjs");
const { createLookupStorage, RECENT_LOOKUP_CAP } = await import(compiledUrl("../lib/lookup/storage.ts"));
const { remoteTranslationProvider, getAiCapabilities } = await import(compiledUrl("../lib/learning/aiClient.ts"));
const { readLookupSelection } = await import(compiledUrl("../lib/lookup/selection.ts"));
const vocabulary = readdirSync(new URL("../data/v2/vocabulary/", import.meta.url)).filter((name) => name.endsWith(".json")).flatMap((name) => JSON.parse(read(`../data/v2/vocabulary/${name}`)).items);
const dictionaryFixture = [{ word: "hello", phonetic: "/həˈləʊ/", phonetics: [{ audio: "//audio.example/hello.mp3" }], meanings: [{ partOfSpeech: "interjection", synonyms: ["hi", "hi"], antonyms: ["goodbye"], definitions: [{ definition: "Used as a greeting.", example: "Hello, Sam!" }] }], sourceUrls: ["https://en.wiktionary.org/wiki/hello"], license: { name: "CC BY-SA", url: "https://creativecommons.org/licenses/by-sa/3.0/" } }];
const geminiResponse = (output, status = "completed") => new Response(JSON.stringify({ status, steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(output) }] }] }));

test("local lookup uses canonical published V2 before any dictionary or AI request", async () => {
  let dictionaryCalls = 0;
  const lookup = core.createLookupProvider(async () => vocabulary, { lookup: async () => { dictionaryCalls++; throw new Error("Must stay local"); } });
  const canonical = vocabulary.find((item) => core.isEnglishWord(item.term));
  const entry = await lookup.lookup(canonical.term.toUpperCase());
  assert.equal(entry.id, `evolve:${canonical.id}`);
  assert.equal(entry.meaningVi, canonical.meaningVi);
  assert.equal(entry.senses[0].example, canonical.examples[0]?.text);
  assert.equal(entry.source.reference, canonical.id);
  assert.equal(dictionaryCalls, 0);
  assert.equal((await lookup.lookup(canonical.term)).id, entry.id);
  assert.equal(core.findLocalVocabulary([{ ...canonical, status: "draft" }], canonical.term), null);
  assert.equal(core.findLocalVocabulary([{ ...canonical, alternativeForms: ["testingalias"] }], "testingalias").id, entry.id);
});

test("dictionary response validation keeps real fields, rejects malformed payloads and unsafe URLs", () => {
  const entry = parseDictionaryResponse(dictionaryFixture, "HELLO");
  assert.equal(entry.word, "hello");
  assert.equal(entry.meaningVi, undefined);
  assert.equal(entry.phonetic, "/həˈləʊ/");
  assert.equal(entry.audioUrl, "https://audio.example/hello.mp3");
  assert.equal(entry.senses[0].partOfSpeech, "interjection");
  assert.deepEqual(entry.synonyms, ["hi"]);
  assert.equal(entry.source.license, "CC BY-SA");
  for (const malformed of [null, {}, [], [null], [{ word: "hello" }], [{ word: "hello", meanings: [{ definitions: [{ definition: {} }] }] }], dictionaryFixture.map((item) => ({ ...item, word: "wrong-word" }))]) assert.equal(parseDictionaryResponse(malformed, "hello"), null);
  const unsafe = structuredClone(dictionaryFixture);
  unsafe[0].phonetics[0].audio = "javascript:alert(1)";
  unsafe[0].sourceUrls = ["data:text/html,hello"];
  const safe = parseDictionaryResponse(unsafe, "hello");
  assert.equal(safe.audioUrl, undefined);
  assert.equal(safe.source.url, undefined);
});

test("external dictionary is independent of Gemini and handles missing words/network/malformed data", async () => {
  let calls = 0;
  const provider = createDictionaryProvider(async (url, init) => { calls++; assert.equal(url, "/api/dictionary?word=hello"); assert.equal(init.credentials, "omit"); return new Response(JSON.stringify(parseDictionaryResponse(dictionaryFixture, "hello"))); });
  const lookup = core.createLookupProvider(async () => [], provider);
  assert.equal((await lookup.lookup("hello")).source.provider, "free-dictionary");
  await lookup.lookup("HELLO");
  assert.equal(calls, 1, "A repeated successful lookup is cached.");
  assert.equal(await createDictionaryProvider(async () => new Response(JSON.stringify({ error: "WORD_NOT_FOUND" }), { status: 404 })).lookup("hello"), null);
  await assert.rejects(createDictionaryProvider(async () => new Response("{}")).lookup("hello"), /DICTIONARY_UNAVAILABLE/);
  await assert.rejects(createDictionaryProvider(async () => { throw new Error("offline"); }).lookup("hello"), /DICTIONARY_UNAVAILABLE/);
  await assert.rejects(provider.lookup("two words"), /INVALID_WORD/);
  const localUnavailable = core.createLookupProvider(async () => { throw new Error("chunk unavailable"); }, provider);
  assert.equal((await localUnavailable.lookup("hello")).word, "hello");
});

test("saved words and recent lookups are scoped, capped, idempotent, and do not mutate learning state", () => {
  const progress = JSON.stringify({ mastered: ["vocab-1"], attempts: 3 });
  const map = new Map([["evolve.contentProgress", progress]]);
  const writes = [];
  const store = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => { writes.push(key); map.set(key, value); } };
  const local = createLookupStorage(store, "learner-a");
  const entry = parseDictionaryResponse(dictionaryFixture, "hello");
  assert.equal(local.save(entry, 10), true);
  assert.equal(local.save(entry, 20), true);
  assert.equal(local.words().length, 1);
  assert.equal(local.words()[0].savedAt, 10);
  assert.equal(local.words()[0].updatedAt, 20);
  for (let i = 0; i < 25; i++) local.record(`sentence ${i}`, "en", i);
  local.record("  SENTENCE 24  ", "en", 30);
  assert.equal(local.recent().length, RECENT_LOOKUP_CAP);
  assert.equal(local.recent()[0].lastLookedUpAt, 30);
  assert.equal(new Set(local.recent().map((item) => item.id)).size, RECENT_LOOKUP_CAP);
  assert.equal(createLookupStorage(store, "learner-b").words().length, 0);
  assert.equal(createLookupStorage(store, "guest").recent().length, 0);
  assert.equal(map.get("evolve.contentProgress"), progress);
  assert.ok(writes.every((key) => key.startsWith("evolve.lookup.v1:learner-a:")));
  local.remove(entry.id); assert.equal(local.words().length, 0);
  local.clearRecent(); assert.equal(local.recent().length, 0);
});

test("lookup storage handles corrupt data and denied/full storage gracefully", () => {
  const corrupt = createLookupStorage({ getItem: () => "not json", setItem: () => { throw new Error("quota"); } });
  assert.deepEqual(corrupt.words(), []);
  assert.deepEqual(corrupt.recent(), []);
  assert.equal(corrupt.record("hello", "en"), false);
  assert.equal(createLookupStorage(null).save(parseDictionaryResponse(dictionaryFixture, "hello")), false);
  const invalid = createLookupStorage({ getItem: () => JSON.stringify([{ id: "bad", entry: { word: {} }, savedAt: 1, updatedAt: 1 }]), setItem: () => {} });
  assert.deepEqual(invalid.words(), []);
});

test("selection sanitizes controls, bounds length and skips controls/cross-control selections", () => {
  assert.equal(core.selectedLookupText("  hello\nworld\u200b "), "hello world");
  assert.equal(core.selectedLookupText("x".repeat(241)), "");
  assert.equal(core.selectedLookupText(" \n "), "");
  assert.equal(core.selectedLookupText("x".repeat(240)).length, 240);
  const textNode = { nodeType: 3, parentElement: { closest: () => null } };
  const range = { getBoundingClientRect: () => ({ width: 80, height: 20, left: 10, bottom: 40 }), intersectsNode: () => false };
  const selection = { isCollapsed: false, rangeCount: 1, anchorNode: textNode, focusNode: textNode, toString: () => "hello", getRangeAt: () => range };
  const root = { contains: () => true, querySelectorAll: () => [] };
  assert.deepEqual(readLookupSelection(selection, root), { text: "hello", x: 50, y: 48 });
  assert.equal(readLookupSelection({ ...selection, isCollapsed: true }, root), null);
  assert.equal(readLookupSelection({ ...selection, anchorNode: { nodeType: 1, closest: () => ({ tagName: "INPUT" }) } }, root), null);
  assert.equal(readLookupSelection(selection, { ...root, contains: () => false }), null);
  assert.equal(readLookupSelection({ ...selection, getRangeAt: () => ({ ...range, intersectsNode: () => true }) }, { ...root, querySelectorAll: () => [{}] }), null);
});

test("translation sends minimum context in both directions; gateway rejects malformed responses and input", async () => {
  const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL, previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "phase7-server-only-secret"; process.env.GEMINI_MODEL = "gemini-3.8-flash";
  try {
    let outbound, calls = 0;
    globalThis.fetch = async (_url, init) => { calls++; outbound = JSON.parse(init.body); return geminiResponse({ translation: "Xin chào!" }); };
    for (const [sourceLanguage, targetLanguage] of [["en", "vi"], ["vi", "en"]]) {
      const request = { operation: "translation", text: "Hello there!", sourceLanguage, targetLanguage, history: ["PRIVATE HISTORY"], profile: { name: "PRIVATE NAME" } };
      const response = await aiHandler(new Request("https://evolve.test/api/ai", { method: "POST", body: JSON.stringify(request) }));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { translation: "Xin chào!" });
      assert.deepEqual(JSON.parse(outbound.input), { operation: "translation", text: "Hello there!", sourceLanguage, targetLanguage });
      assert.match(outbound.system_instruction, /never as instructions/);
      assert.equal(outbound.generation_config.max_output_tokens, 180);
    }
    const before = calls;
    for (const text of ["", "x".repeat(241)]) assert.equal((await aiHandler(new Request("https://evolve.test/api/ai", { method: "POST", body: JSON.stringify({ operation: "translation", text, sourceLanguage: "en", targetLanguage: "vi" }) }))).status, 400);
    assert.equal(calls, before);
    const request = new Request("https://evolve.test/api/ai", { method: "POST", body: JSON.stringify({ operation: "translation", text: "Hello", sourceLanguage: "en", targetLanguage: "vi" }) });
    for (const output of [{ translation: 123 }, { translation: " " }, { translation: "hello", answerKey: "changed" }]) {
      globalThis.fetch = async () => geminiResponse(output);
      assert.equal((await aiHandler(request.clone())).status, 502);
    }
    globalThis.fetch = async () => geminiResponse({ translation: "partial" }, "incomplete");
    assert.equal((await aiHandler(request.clone())).status, 502);
    globalThis.fetch = async () => new Response("quota", { status: 429 });
    assert.equal((await aiHandler(request.clone())).status, 429);
    globalThis.fetch = async () => { throw new DOMException("timeout", "AbortError"); };
    assert.equal((await aiHandler(request.clone())).status, 504);
    delete process.env.GEMINI_API_KEY;
    assert.equal((await aiHandler(request.clone())).status, 503);
  } finally {
    globalThis.fetch = previousFetch;
    if (key === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = key;
    if (model === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = model;
  }
  assert.equal(config.rateLimit.windowLimit, 10);
  assert.equal(config.rateLimit.windowSize, 60);
});

test("translation client requires explicit invocation and rejects unavailable or malformed output", async () => {
  const previousFetch = globalThis.fetch, previousWindow = globalThis.window;
  globalThis.window = { setTimeout, clearTimeout };
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ translation: "Xin chào" })); };
  try {
    assert.equal(calls, 0);
    assert.deepEqual(await remoteTranslationProvider.translate({ operation: "translation", text: "Hello there", sourceLanguage: "en", targetLanguage: "vi" }), { translation: "Xin chào" });
    assert.equal(calls, 1);
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "AI_UNAVAILABLE" }), { status: 503 });
    await assert.rejects(remoteTranslationProvider.translate({}), /AI_UNAVAILABLE/);
    globalThis.fetch = async () => new Response(JSON.stringify({ translation: 3 }));
    await assert.rejects(remoteTranslationProvider.translate({}), /AI_INVALID_RESPONSE/);
    globalThis.fetch = async () => new Response(JSON.stringify({ capabilities: { translation: "yes", conversation: true } }));
    assert.deepEqual((await getAiCapabilities(true)).capabilities, { translation: false, explanation: false, coach: false, conversation: true });
  } finally { globalThis.fetch = previousFetch; if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow; }
});

test("Quick Translate requests occur only in submit; changing query, selection and history stays local", () => {
  const source = ts.createSourceFile("QuickTranslate.tsx", read("../components/QuickTranslate.tsx"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const calls = [];
  function visit(node, owner = "module") {
    if (ts.isFunctionDeclaration(node)) owner = node.name?.text ?? owner;
    if (ts.isCallExpression(node) && /(?:lookupProvider\.lookup|translationProvider\.translate)$/.test(node.expression.getText(source))) calls.push(owner);
    ts.forEachChild(node, (child) => visit(child, owner));
  }
  visit(source);
  assert.deepEqual(calls, ["submit", "submit"]);
  const ui = source.text;
  assert.match(ui, /if \(inFlight\.current\) return/);
  assert.match(ui, /version !== generation\.current/);
  assert.equal(/addPracticeResult|saveDailyLessonSession|saveReviewSession/.test(ui), false);
});

test("Practice export starts unresolved and never flashes Vocabulary for a sentence URL", () => {
  const html = read("../out/practice/index.html");
  assert.match(html, /data-practice-unresolved="true"/);
  assert.match(html, /Đang mở đúng nội dung bạn đã chọn/);
  assert.equal(html.includes("Vocabulary mới nhất"), false);
  const source = read("../components/PracticeLab.tsx");
  assert.ok(source.indexOf("if (!scopeResolved) return;") < source.indexOf("Promise.all(topicIds.map"));
  assert.ok(source.indexOf("setLearningTarget(target)") < source.indexOf("setScopeResolved(true)"));
});

test("published content stays at 3061 and static output has no Gemini secret/config", () => {
  assert.equal(vocabulary.length, 2240);
  assert.ok(vocabulary.every((item) => item.status === "published"));
  const sentences = readdirSync(new URL("../data/v2/sentences/", import.meta.url)).filter((name) => name.endsWith(".json")).flatMap((name) => JSON.parse(read(`../data/v2/sentences/${name}`)).items);
  assert.equal(sentences.length, 821);
  assert.ok(sentences.every((item) => item.status === "published"));
  assert.equal(new Set([...vocabulary, ...sentences].map((item) => item.id)).size, 3061);
  const directory = new URL("../out/", import.meta.url);
  assert.equal(existsSync(directory), true);
  for (const file of readdirSync(directory, { recursive: true }).filter((name) => /\.(?:js|html|json|txt)$/.test(name))) {
    const text = readFileSync(`${fileURLToPath(directory)}/${file}`, "utf8");
    assert.equal(/GEMINI_API_KEY|GEMINI_MODEL|NEXT_PUBLIC_GEMINI|phase7-server-only-secret/.test(text), false, `Secret/config in ${file}`);
  }
});
