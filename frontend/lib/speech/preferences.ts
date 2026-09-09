export type SpeechLanguage = "en-US" | "vi-VN";
export interface SpeechPreferences { schemaVersion: 1; englishVoice: string; vietnameseVoice: string; rate: number; }
export const DEFAULT_SPEECH_PREFERENCES: SpeechPreferences = { schemaVersion: 1, englishVoice: "", vietnameseVoice: "", rate: 1 };
export const SPEECH_PREFERENCES_KEY = "evolve.speech.v1";

export function normalizeSpeechPreferences(value: unknown): SpeechPreferences {
  const data = value && typeof value === "object" ? value as Partial<SpeechPreferences> : {};
  return { schemaVersion: 1,
    englishVoice: typeof data.englishVoice === "string" ? data.englishVoice.slice(0, 600) : "",
    vietnameseVoice: typeof data.vietnameseVoice === "string" ? data.vietnameseVoice.slice(0, 600) : "",
    rate: typeof data.rate === "number" && Number.isFinite(data.rate) ? Math.min(1.2, Math.max(.8, data.rate)) : 1,
  };
}

export interface SpeechPreferenceStore { read(): SpeechPreferences; save(value: SpeechPreferences): boolean; }
export function createSpeechPreferenceStore(getStorage: () => Pick<Storage, "getItem" | "setItem"> | null): SpeechPreferenceStore {
  return {
    read() { try { return normalizeSpeechPreferences(JSON.parse(getStorage()?.getItem(SPEECH_PREFERENCES_KEY) ?? "null")); } catch { return { ...DEFAULT_SPEECH_PREFERENCES }; } },
    save(value) { try { const storage = getStorage(); if (!storage) return false; storage.setItem(SPEECH_PREFERENCES_KEY, JSON.stringify(normalizeSpeechPreferences(value))); return true; } catch { return false; } },
  };
}
