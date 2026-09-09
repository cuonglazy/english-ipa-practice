import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import dictionaryHandler from "../netlify/functions/dictionary.mjs";
import { normalizeDictionaryWord, parseDictionaryResponse } from "../lib/lookup/dictionaryPayload.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const cache = new Map();
function compiledUrl(path) {
  const url = new URL(path, import.meta.url);
  if (cache.has(url.href)) return cache.get(url.href);
  let code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  code = code.replace(/from "(\.\.?\/[^"\n]+)"/g, (_match, dependency) => `from "${compiledUrl(new URL(/\.[cm]?[jt]s$/.test(dependency) ? dependency : `${dependency}.ts`, url).href)}"`);
  const result = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  cache.set(url.href, result); return result;
}
const { createTtsProvider, selectSpeechVoice, compatibleVoices, voiceId } = await import(compiledUrl("../lib/speech/tts.ts"));
const { createSpeechPreferenceStore, SPEECH_PREFERENCES_KEY } = await import(compiledUrl("../lib/speech/preferences.ts"));
const { createDictionaryProvider } = await import(compiledUrl("../lib/lookup/dictionary.ts"));
const { createLookupProvider } = await import(compiledUrl("../lib/lookup/core.ts"));

const voice = (name, lang, systemDefault = false) => ({ name, voiceURI: name, lang, default: systemDefault, localService: true });
const en = voice("English US", "en-US"), gb = voice("English UK", "en-GB"), vi = voice("Vietnamese", "vi-VN"), fr = voice("French default", "fr-FR", true);
function memory() {
  const map = new Map();
  return { map, getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}
function harness(voices = [en, vi], saved = memory()) {
  class Engine extends EventTarget {
    voices = voices;
    spoken = [];
    calls = [];
    getVoices() { this.calls.push("voices"); return this.voices; }
    speak(utterance) { this.calls.push("speak"); this.spoken.push(utterance); }
    cancel() { this.calls.push("cancel"); }
    changeVoices(next) { this.voices = next; this.dispatchEvent(new Event("voiceschanged")); }
  }
  const engine = new Engine();
  const store = createSpeechPreferenceStore(() => saved);
  const service = createTtsProvider(() => ({ synthesis: engine, createUtterance: (text) => ({ text }) }), store, 15);
  return { engine, store, service, saved };
}

test("voice selection stays in requested language: preference, exact BCP-47, same base, compatible default", () => {
  const voices = [fr, vi, gb, en];
  assert.equal(selectSpeechVoice(voices, "en-US"), en);
  assert.equal(selectSpeechVoice(voices, "vi-VN"), vi);
  assert.equal(selectSpeechVoice(voices, "en-US", voiceId(gb)), gb);
  assert.equal(selectSpeechVoice(voices, "en-US", voiceId(vi)), en);
  assert.equal(selectSpeechVoice(voices, "vi-VN", voiceId(en)), vi);
  assert.deepEqual(compatibleVoices(voices, "vi-VN"), [vi]);
  assert.equal(selectSpeechVoice([fr, gb], "en-US"), gb);
  assert.equal(selectSpeechVoice([voice("Vietnamese US", "vi-US")], "vi-VN").lang, "vi-US");
  assert.equal(selectSpeechVoice([fr, en], "vi-VN"), null);
  assert.equal(selectSpeechVoice([fr, vi], "en-US"), null);
  assert.equal(selectSpeechVoice([voice("Underscore", "EN_us")], "en-US").name, "Underscore");
});

test("voiceschanged resolves initially empty voices and refreshes the cached list", async () => {
  const { engine, service } = harness([]);
  const request = service.speak("Hello", "en-US");
  assert.equal(service.getSnapshot().status, "loading");
  assert.equal(engine.spoken.length, 0);
  engine.changeVoices([en]);
  await Promise.resolve();
  assert.equal(engine.spoken.length, 1);
  assert.equal(engine.spoken[0].voice, en);
  engine.spoken[0].onstart(); assert.equal(service.getSnapshot().status, "playing");
  engine.spoken[0].onend(); assert.equal(await request, "ended");
  engine.changeVoices([en, vi]);
  assert.deepEqual(service.getSnapshot().voices, [en, vi]);
  const second = service.speak("Xin chào", "vi-VN");
  assert.equal(engine.spoken[1].voice, vi);
  engine.spoken[1].onend(); assert.equal(await second, "ended");
  service.dispose();
});

test("missing Vietnamese and English voices return unavailable without cross-language playback", async () => {
  for (const [voices, language] of [[[en], "vi-VN"], [[vi], "en-US"], [[], "en-US"]]) {
    const { engine, service } = harness(voices);
    assert.equal(await service.speak("Example", language), "unavailable");
    assert.equal(engine.spoken.length, 0);
    assert.match(service.getSnapshot().message, /chưa có giọng/);
    service.dispose();
  }
});

test("stored separate voice choices and speech speed survive service recreation without touching Mastery", async () => {
  const saved = memory(); saved.map.set("evolve.contentProgress", "unchanged");
  const first = harness([en, gb, vi], saved);
  assert.equal(first.service.savePreferences({ schemaVersion: 1, englishVoice: voiceId(gb), vietnameseVoice: voiceId(vi), rate: 1.2 }), true);
  first.service.dispose();
  const { service, engine } = harness([en, gb, vi], saved);
  const request = service.speak("Hello", "en-US");
  const utterance = engine.spoken[0];
  assert.equal(utterance.voice, gb);
  assert.equal(utterance.lang, "en-US");
  assert.equal(utterance.rate, 1.2); assert.equal(utterance.pitch, 1); assert.equal(utterance.volume, 1);
  utterance.onend(); await request;
  const vietnamese = service.speak("Xin chào", "vi-VN");
  assert.equal(engine.spoken[1].lang, "vi-VN"); assert.equal(engine.spoken[1].voice, vi);
  engine.spoken[1].onend(); await vietnamese;
  assert.deepEqual([...saved.map.keys()].sort(), ["evolve.contentProgress", SPEECH_PREFERENCES_KEY].sort());
  assert.equal(saved.map.get("evolve.contentProgress"), "unchanged");
  service.dispose();
});

test("cancel/restart settles old playback; stale events cannot overwrite the new playing state", async () => {
  const { engine, service } = harness();
  const first = service.speak("Hello", "en-US", { owner: "first" });
  const old = engine.spoken[0]; old.onstart();
  const second = service.speak("Xin chào", "vi-VN", { owner: "second" });
  assert.equal(await first, "cancelled");
  assert.deepEqual(engine.calls.filter((event) => event !== "voices"), ["cancel", "speak", "cancel", "speak"]);
  engine.spoken[1].onstart(); old.onend(); old.onerror({ error: "interrupted" });
  assert.equal(service.getSnapshot().status, "playing");
  assert.equal(service.getSnapshot().owner, "second");
  service.cancel("first"); assert.equal(service.getSnapshot().status, "playing");
  service.cancel("second"); assert.equal(await second, "cancelled");
  service.dispose();
});

test("cancel while voices load never starts stale speech; speech error updates the button state", async () => {
  const { engine, service } = harness([]);
  const pending = service.speak("Hello", "en-US", { owner: "lookup" });
  service.cancel("lookup"); engine.changeVoices([en]);
  assert.equal(await pending, "cancelled"); assert.equal(engine.spoken.length, 0);
  const failed = service.speak("Hello", "en-US");
  engine.spoken[0].onerror({ error: "voice-unavailable" });
  assert.equal(await failed, "error"); assert.match(service.getSnapshot().message, /Chưa phát/);
  service.dispose();
});

test("real dictionary audio and TTS interrupt each other without replacing provider audio", async () => {
  const { service, engine } = harness();
  let pauses = 0;
  const audio = { pause: () => pauses++ };
  const spoken = service.speak("Hello", "en-US");
  service.playProviderAudio(audio); assert.equal(await spoken, "cancelled");
  const next = service.speak("Xin chào", "vi-VN");
  assert.equal(pauses, 1); engine.spoken[1].onend(); await next;
  service.dispose();
});

test("denied/corrupt speech preference storage remains usable and rate is bounded", () => {
  const bad = createSpeechPreferenceStore(() => { throw new Error("denied"); });
  assert.equal(bad.read().rate, 1); assert.equal(bad.save({ rate: 1 }), false);
  const saved = memory(); saved.setItem(SPEECH_PREFERENCES_KEY, "bad JSON");
  const store = createSpeechPreferenceStore(() => saved); assert.equal(store.read().englishVoice, "");
  store.save({ rate: 9 }); assert.equal(store.read().rate, 1.2);
  store.save({ rate: .1 }); assert.equal(store.read().rate, .8);
});

const fixtures = {
  hello: { partOfSpeech: "interjection", definition: "Used as a greeting.", example: "Hello, Sam!" },
  environment: { partOfSpeech: "noun", definition: "The surroundings in which a person, animal or plant lives." },
  developer: { partOfSpeech: "noun", definition: "A person who develops software." },
  beautiful: { partOfSpeech: "adjective", definition: "Pleasing to the senses or mind." },
};
function upstream(word) { return [{ word, phonetics: [{ text: "/test/", audio: `//audio.example/${word}.mp3` }], meanings: [{ partOfSpeech: fixtures[word].partOfSpeech, definitions: [fixtures[word]] }], secretProviderField: "must not leak", sourceUrls: [`https://en.wiktionary.org/wiki/${word}`] }]; }

test("GET dictionary proxy returns normalized hello/environment/developer/beautiful and semantic 404", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(init.redirect, "error");
    const word = decodeURIComponent(new URL(url).pathname.split("/").at(-1));
    return word in fixtures ? new Response(JSON.stringify(upstream(word))) : new Response("{}", { status: 404 });
  };
  try {
    for (const word of Object.keys(fixtures)) {
      const response = await dictionaryHandler(new Request(`https://evolve.test/api/dictionary?word=${word}`));
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.id, `dictionary:en:${word}`);
      assert.equal(body.audioUrl, `https://audio.example/${word}.mp3`);
      assert.equal(body.senses[0].definition, fixtures[word].definition);
      assert.equal(body.meanings, undefined); assert.equal(body.secretProviderField, undefined);
    }
    const missing = await dictionaryHandler(new Request("https://evolve.test/api/dictionary?word=zzzevolvenowordzz"));
    assert.equal(missing.status, 404); assert.deepEqual(await missing.json(), { error: "WORD_NOT_FOUND" });
  } finally { globalThis.fetch = previousFetch; }
});

test("dictionary gateway validates input/GET-only, malformed upstream, safe errors and timeout", async () => {
  const previousFetch = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("{}"); };
  try {
    for (const query of ["", "?word=hello%20world", "?word=../hello", "?word=x&word=hello", "?word=" + "a".repeat(81), "?word=x%00y"]) assert.equal((await dictionaryHandler(new Request(`https://evolve.test/api/dictionary${query}`))).status, 400);
    assert.equal((await dictionaryHandler(new Request("https://evolve.test/api/dictionary?word=hello", { method: "POST" }))).status, 405);
    assert.equal(calls, 0);
    assert.equal(normalizeDictionaryWord("  HeLLo  "), "hello");
    const request = new Request("https://evolve.test/api/dictionary?word=hello");
    for (const fail of [async () => new Response("{}"), async () => new Response("upstream private error", { status: 503 }), async () => { throw new DOMException("timeout", "AbortError"); }, async () => new Response("x".repeat(128_001))]) {
      globalThis.fetch = fail;
      const result = await dictionaryHandler(request);
      assert.equal(result.status, 502); assert.deepEqual(await result.json(), { error: "DICTIONARY_UNAVAILABLE" });
    }
  } finally { globalThis.fetch = previousFetch; }
});

test("dictionary browser provider uses same-origin proxy and distinguishes missing route from missing word", async () => {
  const provider = createDictionaryProvider(async (url) => {
    assert.equal(url, "/api/dictionary?word=hello");
    return new Response(JSON.stringify(parseDictionaryResponse(upstream("hello"), "hello")));
  });
  assert.equal((await provider.lookup(" HeLLo ")).word, "hello");
  await assert.rejects(createDictionaryProvider(async () => new Response("<html>Not Found</html>", { status: 404 })).lookup("hello"), /DICTIONARY_UNAVAILABLE/);
  assert.equal(await createDictionaryProvider(async () => new Response(JSON.stringify({ error: "WORD_NOT_FOUND" }), { status: 404 })).lookup("zzzevolvenowordzz"), null);
});

test("EVOLVE published vocabulary still wins before the dictionary proxy", async () => {
  const vocabulary = readdirSync(new URL("../data/v2/vocabulary/", import.meta.url)).filter((name) => name.endsWith(".json")).flatMap((name) => JSON.parse(read(`../data/v2/vocabulary/${name}`)).items);
  let remoteCalls = 0;
  const lookup = createLookupProvider(async () => vocabulary, { lookup: async (word) => { remoteCalls++; return parseDictionaryResponse(upstream(word), word); } });
  for (const word of ["environment", "developer"]) assert.equal((await lookup.lookup(word)).source.provider, "evolve-v2");
  assert.equal(remoteCalls, 0);
  for (const word of ["hello", "beautiful"]) assert.equal((await lookup.lookup(word)).source.provider, "free-dictionary");
  assert.equal(remoteCalls, 2);
});

test("all browser TTS is centralized and known Vietnamese content is explicitly labeled", () => {
  for (const name of readdirSync(new URL("../components/", import.meta.url)).filter((name) => name.endsWith(".tsx"))) assert.equal(/speechSynthesis|SpeechSynthesisUtterance|\.getVoices\(/.test(read(`../components/${name}`)), false, `Scattered TTS in ${name}`);
  const review = read("../components/ReviewSession.tsx");
  assert.ok(review.includes('language={current.kind === "recognition" ? "vi-VN" : "en-US"}'));
  const lookup = read("../components/QuickTranslate.tsx");
  assert.ok(lookup.includes('language={language === "en" ? "vi-VN" : "en-US"}'));
  assert.ok(lookup.includes('text={entry.meaningVi} language="vi-VN"'));
  assert.ok(lookup.includes('entry.audioUrl ? <DictionaryAudio'));
  assert.ok(lookup.includes('Không tìm thấy từ này.'));
  assert.ok(lookup.includes('Từ điển tạm thời không khả dụng. Hãy thử lại sau.'));
});
