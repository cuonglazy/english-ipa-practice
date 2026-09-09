import { createSpeechPreferenceStore, DEFAULT_SPEECH_PREFERENCES, normalizeSpeechPreferences, type SpeechLanguage, type SpeechPreferences, type SpeechPreferenceStore } from "./preferences";

export type SpeechStatus = "idle" | "loading" | "playing" | "ended" | "cancelled" | "unavailable" | "error";
export interface SpeechState {
  status: SpeechStatus; owner: string | null; message: string;
  voices: SpeechSynthesisVoice[]; preferences: SpeechPreferences;
}
export interface SpeechOptions { owner?: string; rate?: number; }
export interface TtsProvider {
  speak(text: string, language: SpeechLanguage, options?: SpeechOptions): Promise<SpeechStatus>;
  cancel(owner?: string): void;
}
interface SpeechEnvironment { synthesis: SpeechSynthesis; createUtterance(text: string): SpeechSynthesisUtterance; }
const canonicalLanguage = (language: string) => language.toLowerCase().replace(/_/g, "-");
export const voiceId = (voice: SpeechSynthesisVoice) => `${voice.voiceURI || voice.name}|${canonicalLanguage(voice.lang)}`;
export function compatibleVoices(voices: SpeechSynthesisVoice[], language: SpeechLanguage) {
  const base = canonicalLanguage(language).split("-")[0];
  return voices.filter((voice) => canonicalLanguage(voice.lang).split("-")[0] === base);
}
export function selectSpeechVoice(voices: SpeechSynthesisVoice[], language: SpeechLanguage, preference = "") {
  const compatible = compatibleVoices(voices, language);
  return compatible.find((voice) => voiceId(voice) === preference)
    ?? compatible.find((voice) => canonicalLanguage(voice.lang) === canonicalLanguage(language))
    ?? compatible.find((voice) => voice.default)
    ?? compatible[0] ?? null;
}

export const INITIAL_SPEECH_STATE: SpeechState = { status: "idle", owner: null, message: "", voices: [], preferences: DEFAULT_SPEECH_PREFERENCES };

export function createTtsProvider(getEnvironment: () => SpeechEnvironment | null, preferences: SpeechPreferenceStore, voiceWaitMs = 1500) {
  let environment: SpeechEnvironment | null = null;
  let state: SpeechState = { ...INITIAL_SPEECH_STATE, preferences: preferences.read() };
  let generation = 0;
  let finishPlayback: ((status: SpeechStatus, message?: string) => void) | null = null;
  let currentUtterance: SpeechSynthesisUtterance | null = null;
  let providerAudio: Pick<HTMLMediaElement, "pause"> | null = null;
  const subscribers = new Set<() => void>();
  const voiceWaiters = new Set<() => void>();
  const update = (patch: Partial<SpeechState>) => { state = { ...state, ...patch }; subscribers.forEach((notify) => notify()); };

  function refreshVoices() {
    try { update({ voices: [...new Map((environment?.synthesis.getVoices() ?? []).map((voice) => [voiceId(voice), voice])).values()] }); } catch { update({ voices: [] }); }
    voiceWaiters.forEach((notify) => notify());
  }
  function initialize() {
    if (environment) return;
    try { environment = getEnvironment(); } catch { environment = null; }
    if (!environment) return;
    update({ preferences: preferences.read() });
    environment.synthesis.addEventListener("voiceschanged", refreshVoices);
    refreshVoices();
  }
  function cancel(owner?: string) {
    if (owner && state.owner !== owner) return;
    finishPlayback?.("cancelled");
    generation += 1;
    if (state.status === "loading" || state.status === "playing") update({ status: "cancelled", message: "" });
    currentUtterance = null;
    try { environment?.synthesis.cancel(); } catch { /* Cancellation is best effort. */ }
    voiceWaiters.forEach((notify) => notify());
  }
  function stopProviderAudio() { providerAudio?.pause(); providerAudio = null; }
  function waitForVoice(language: SpeechLanguage, preferred: string, version: number) {
    return new Promise<SpeechSynthesisVoice | null>((resolve) => {
      const finish = (voice: SpeechSynthesisVoice | null) => { clearTimeout(timer); voiceWaiters.delete(check); resolve(voice); };
      const check = () => {
        const voice = selectSpeechVoice(state.voices, language, preferred);
        if (version !== generation || voice) finish(version === generation ? voice : null);
      };
      const timer = setTimeout(() => finish(selectSpeechVoice(state.voices, language, preferred)), voiceWaitMs);
      voiceWaiters.add(check); check();
    });
  }

  async function speak(text: string, language: SpeechLanguage, options: SpeechOptions = {}): Promise<SpeechStatus> {
    initialize(); cancel(); stopProviderAudio();
    const version = generation;
    const owner = options.owner ?? "speech";
    if (!environment || !["en-US", "vi-VN"].includes(language)) {
      update({ owner, status: "unavailable", message: "Trình duyệt chưa hỗ trợ giọng đọc phù hợp." }); return "unavailable";
    }
    const clean = text.trim();
    if (!clean || clean.length > 3000) { update({ owner, status: "error", message: "Nội dung chưa phù hợp để đọc. Hãy chọn một đoạn ngắn hơn." }); return "error"; }
    update({ owner, status: "loading", message: "" });
    const preferred = language === "vi-VN" ? state.preferences.vietnameseVoice : state.preferences.englishVoice;
    // Start synchronously when possible to retain the browser's user gesture.
    const voice = selectSpeechVoice(state.voices, language, preferred) ?? await waitForVoice(language, preferred, version);
    if (version !== generation) return "cancelled";
    if (!voice) {
      update({ status: "unavailable", message: language === "vi-VN" ? "Thiết bị chưa có giọng tiếng Việt. Hãy cài giọng tiếng Việt trong cài đặt thiết bị rồi thử lại." : "Thiết bị chưa có giọng tiếng Anh. Hãy cài giọng tiếng Anh trong cài đặt thiết bị rồi thử lại." });
      return "unavailable";
    }
    const engine = environment.synthesis;
    return new Promise<SpeechStatus>((resolve) => {
      let settled = false;
      let startTimer: ReturnType<typeof setTimeout> | undefined;
      const finish = (status: SpeechStatus, message = "") => {
        if (settled) return;
        settled = true; clearTimeout(startTimer);
        if (version === generation) { currentUtterance = null; finishPlayback = null; update({ status, message }); }
        resolve(status);
      };
      finishPlayback = finish;
      try {
        const utterance = environment!.createUtterance(clean);
        currentUtterance = utterance;
        utterance.lang = language; utterance.voice = voice;
        utterance.rate = Math.min(1.2, Math.max(.8, options.rate ?? state.preferences.rate));
        utterance.pitch = 1; utterance.volume = 1;
        utterance.onstart = () => { if (!settled && version === generation) { clearTimeout(startTimer); update({ status: "playing" }); } };
        utterance.onend = () => finish("ended");
        utterance.onerror = (event) => finish(event.error === "canceled" || event.error === "interrupted" ? "cancelled" : "error", event.error === "canceled" || event.error === "interrupted" ? "" : "Chưa phát được giọng đọc. Hãy thử lại hoặc chọn giọng khác trong Cài đặt.");
        startTimer = setTimeout(() => { finish("error", "Giọng đọc chưa khởi động. Hãy bấm nghe lại hoặc chọn giọng khác."); engine.cancel(); }, 6000);
        engine.speak(currentUtterance);
      } catch { finish("error", "Chưa phát được giọng đọc. Hãy thử lại sau."); }
    });
  }

  return {
    initialize, speak, cancel,
    getSnapshot: () => state,
    getServerSnapshot: () => INITIAL_SPEECH_STATE,
    subscribe(notify: () => void) { subscribers.add(notify); return () => { subscribers.delete(notify); }; },
    savePreferences(value: SpeechPreferences) {
      const normalized = normalizeSpeechPreferences(value);
      if (!preferences.save(normalized)) return false;
      cancel(); update({ preferences: normalized }); return true;
    },
    playProviderAudio(audio: Pick<HTMLMediaElement, "pause">) { cancel(); if (providerAudio !== audio) stopProviderAudio(); providerAudio = audio; },
    stopProviderAudio,
    dispose() { cancel(); stopProviderAudio(); environment?.synthesis.removeEventListener("voiceschanged", refreshVoices); environment = null; subscribers.clear(); },
  };
}

export const tts = createTtsProvider(
  () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined"
    ? { synthesis: window.speechSynthesis, createUtterance: (text) => new SpeechSynthesisUtterance(text) } : null,
  createSpeechPreferenceStore(() => typeof window === "undefined" ? null : window.localStorage),
);
