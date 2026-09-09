import { safeHttpsUrl, selectedLookupText, wordKey } from "./core";
import type { DictionaryEntry, LookupLanguage, RecentLookup, SavedWord } from "./types";

export const RECENT_LOOKUP_CAP = 20;
export const SAVED_WORD_CAP = 200;
type LocalStore = Pick<Storage, "getItem" | "setItem">;
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const optionalText = (value: unknown) => value === undefined || (typeof value === "string" && value.length <= 1500);

export function validEntry(value: unknown): value is DictionaryEntry {
  if (!object(value) || typeof value.id !== "string" || value.id.length > 300 || typeof value.word !== "string" || !selectedLookupText(value.word)) return false;
  if (![value.meaningVi, value.phonetic, value.audioUrl].every(optionalText) || (value.audioUrl && !safeHttpsUrl(value.audioUrl))) return false;
  if (!Array.isArray(value.senses) || value.senses.length > 5 || !value.senses.every((sense) => object(sense) && [sense.partOfSpeech, sense.definition, sense.example].every(optionalText))) return false;
  if (![value.synonyms, value.antonyms].every((list) => Array.isArray(list) && list.length <= 8 && list.every((item) => typeof item === "string" && item.length <= 80))) return false;
  const source = value.source;
  return object(source) && ["evolve-v2", "free-dictionary"].includes(String(source.provider)) && typeof source.reference === "string"
    && [source.url, source.license, source.licenseUrl].every(optionalText)
    && (!source.url || Boolean(safeHttpsUrl(source.url))) && (!source.licenseUrl || Boolean(safeHttpsUrl(source.licenseUrl)));
}

// An isolated namespace: lookup/saving never writes learning results or Mastery.
export function createLookupStorage(storage: LocalStore | null, ownerId = "guest") {
  const prefix = `evolve.lookup.v1:${encodeURIComponent(ownerId)}`;
  function read(key: string): unknown[] {
    try { const value: unknown = JSON.parse(storage?.getItem(`${prefix}:${key}`) ?? "[]"); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  function write(key: string, value: unknown) {
    try { if (!storage) return false; storage.setItem(`${prefix}:${key}`, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  function recent(): RecentLookup[] {
    return read("recent").filter((item): item is unknown & RecentLookup => object(item) && typeof item.id === "string" && typeof item.query === "string" && Boolean(selectedLookupText(item.query)) && ["en", "vi"].includes(String(item.sourceLanguage)) && typeof item.lastLookedUpAt === "number").slice(0, RECENT_LOOKUP_CAP);
  }
  function words(): SavedWord[] {
    return read("words").filter((item): item is unknown & SavedWord => object(item) && typeof item.id === "string" && validEntry(item.entry) && item.id === item.entry.id && typeof item.savedAt === "number" && typeof item.updatedAt === "number").slice(0, SAVED_WORD_CAP);
  }
  return {
    recent, words,
    record(query: string, sourceLanguage: LookupLanguage, now = Date.now()) {
      const clean = selectedLookupText(query);
      if (!clean) return false;
      const id = `${sourceLanguage}:${wordKey(clean)}`;
      return write("recent", [{ id, query: clean, sourceLanguage, lastLookedUpAt: now }, ...recent().filter((item) => item.id !== id)].slice(0, RECENT_LOOKUP_CAP));
    },
    save(entry: DictionaryEntry, now = Date.now()) {
      if (!validEntry(entry)) return false;
      const existing = words();
      const previous = existing.find((word) => word.id === entry.id);
      if (!previous && existing.length >= SAVED_WORD_CAP) return false;
      return write("words", [{ id: entry.id, entry, savedAt: previous?.savedAt ?? now, updatedAt: now }, ...existing.filter((word) => word.id !== entry.id)]);
    },
    remove(id: string) { return write("words", words().filter((word) => word.id !== id)); },
    clearRecent() { return write("recent", []); },
  };
}

export type LookupStorage = ReturnType<typeof createLookupStorage>;
