export type LookupLanguage = "en" | "vi";

export interface DictionaryEntry {
  id: string;
  word: string;
  meaningVi?: string;
  phonetic?: string;
  audioUrl?: string;
  senses: { partOfSpeech?: string; definition?: string; example?: string }[];
  synonyms: string[];
  antonyms: string[];
  source: { provider: "evolve-v2" | "free-dictionary"; reference: string; url?: string; license?: string; licenseUrl?: string };
}

export interface DictionaryProvider { lookup(word: string): Promise<DictionaryEntry | null>; }
export interface LookupProvider { lookup(word: string): Promise<DictionaryEntry | null>; }
export interface TranslationRequest { operation: "translation"; text: string; sourceLanguage: LookupLanguage; targetLanguage: LookupLanguage; }
export interface TranslationResult { translation: string; }
export interface TranslationProvider { translate(request: TranslationRequest): Promise<TranslationResult>; }

export interface RecentLookup { id: string; query: string; sourceLanguage: LookupLanguage; lastLookedUpAt: number; }
export interface SavedWord { id: string; entry: DictionaryEntry; savedAt: number; updatedAt: number; }
