import { normalizeDictionaryWord } from "./dictionaryPayload.mjs";
import { validEntry } from "./storage";
import type { DictionaryProvider } from "./types";

export function createDictionaryProvider(fetcher: typeof fetch = fetch): DictionaryProvider {
  return { async lookup(value) {
    const word = normalizeDictionaryWord(value);
    if (!word) throw new Error("INVALID_WORD");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetcher(`/api/dictionary?word=${encodeURIComponent(word)}`, { signal: controller.signal, credentials: "omit", headers: { Accept: "application/json" } });
      const payload: unknown = await response.json();
      // A missing local Function can also return 404 HTML; that is unavailable, not a missing word.
      if (response.status === 404 && typeof payload === "object" && payload !== null && "error" in payload && payload.error === "WORD_NOT_FOUND") return null;
      if (!response.ok) throw new Error("DICTIONARY_UNAVAILABLE");
      if (!validEntry(payload) || payload.source.provider !== "free-dictionary" || payload.id !== `dictionary:en:${word}` || normalizeDictionaryWord(payload.word) !== word) throw new Error("INVALID_DICTIONARY_RESPONSE");
      return payload;
    } catch {
      throw new Error("DICTIONARY_UNAVAILABLE");
    } finally { clearTimeout(timeout); }
  } };
}
