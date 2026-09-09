import type { VocabularyItemV2 } from "../learning/types";
import type { DictionaryEntry, DictionaryProvider, LookupProvider } from "./types";
import { MAX_DICTIONARY_WORD_LENGTH, safeHttpsUrl } from "./dictionaryPayload.mjs";
export { MAX_DICTIONARY_WORD_LENGTH, safeHttpsUrl } from "./dictionaryPayload.mjs";

export const MAX_LOOKUP_LENGTH = 240;

export function sanitizeLookupText(value: string) {
  return value.normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
}

export function selectedLookupText(value: string) {
  const cleaned = sanitizeLookupText(value);
  return cleaned.length > 0 && cleaned.length <= MAX_LOOKUP_LENGTH ? cleaned : "";
}

export function isEnglishWord(value: string) {
  return value.length <= MAX_DICTIONARY_WORD_LENGTH && /^[a-z]+(?:['’\-][a-z]+)*$/i.test(value);
}

export function wordKey(value: string) { return sanitizeLookupText(value).toLowerCase().replace(/’/g, "'"); }

export function findLocalVocabulary(items: VocabularyItemV2[], query: string): DictionaryEntry | null {
  const key = wordKey(query);
  const published = items.filter((item) => item.status === "published");
  const item = published.find((item) => wordKey(item.term) === key)
    ?? published.find((item) => item.alternativeForms?.some((form) => wordKey(form) === key));
  if (!item) return null;
  const pronunciation = item.pronunciations.default ?? item.pronunciations["en-US"] ?? item.pronunciations["en-GB"];
  return {
    id: `evolve:${item.id}`, word: item.term, meaningVi: item.meaningVi || undefined,
    phonetic: pronunciation?.ipa || undefined, audioUrl: safeHttpsUrl(pronunciation?.audioUrl),
    senses: [{ partOfSpeech: item.partOfSpeech ?? undefined, definition: item.definitionEn, example: item.examples[0]?.text }],
    synonyms: [], antonyms: [], source: { provider: "evolve-v2", reference: item.id },
  };
}

export function createLookupProvider(loadLocal: () => Promise<VocabularyItemV2[]>, dictionary: DictionaryProvider): LookupProvider {
  const cache = new Map<string, DictionaryEntry>();
  return { async lookup(query) {
    const word = selectedLookupText(query);
    if (!isEnglishWord(word)) throw new Error("INVALID_WORD");
    const key = wordKey(word);
    const cached = cache.get(key);
    if (cached) return cached;
    // An unavailable local chunk must not prevent the independent dictionary lookup.
    const local = await loadLocal().then((items) => findLocalVocabulary(items, word)).catch(() => null);
    const entry = local ?? await dictionary.lookup(word);
    if (entry) {
      if (cache.size >= 50) cache.delete(cache.keys().next().value!);
      cache.set(key, entry);
    }
    return entry;
  } };
}
