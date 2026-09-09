"use client";

import { useEffect, useId, useSyncExternalStore } from "react";
import { LoaderCircle, Square, Volume2 } from "lucide-react";
import { tts } from "@/lib/speech/tts";
import type { SpeechLanguage } from "@/lib/speech/preferences";

export function useSpeechState() {
  const state = useSyncExternalStore(tts.subscribe, tts.getSnapshot, tts.getServerSnapshot);
  useEffect(() => { tts.initialize(); }, []);
  return state;
}

export function SpeechButton({ text, language, label = "Nghe", className, iconOnly = false }: { text: string; language: SpeechLanguage; label?: string; className?: string; iconOnly?: boolean }) {
  const owner = useId();
  const state = useSpeechState();
  const active = state.owner === owner && (state.status === "loading" || state.status === "playing");
  const loading = active && state.status === "loading";
  const error = state.owner === owner && (state.status === "error" || state.status === "unavailable") ? state.message : "";
  useEffect(() => () => tts.cancel(owner), [owner, text, language]);
  return <>
    <button type="button" className={className} aria-pressed={active} aria-label={active ? `Dừng ${label.toLowerCase()}` : label} aria-busy={loading} aria-describedby={error ? `${owner}-speech-error` : undefined} onClick={() => { if (active) tts.cancel(owner); else void tts.speak(text, language, { owner }); }}>
      {loading ? <LoaderCircle className="speech-spinner" size={19} /> : active ? <Square size={19} /> : <Volume2 size={19} />}{!iconOnly && <span>{loading ? "Đang chuẩn bị giọng…" : active ? "Dừng đọc" : label}</span>}
    </button>
    {error && <small id={`${owner}-speech-error`} className="speech-status" role="status">{error}</small>}
  </>;
}
