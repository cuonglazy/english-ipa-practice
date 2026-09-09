"use client";

import { useState } from "react";
import { SpeechButton, useSpeechState } from "./SpeechButton";
import { compatibleVoices, tts, voiceId } from "@/lib/speech/tts";
import type { SpeechPreferences } from "@/lib/speech/preferences";

export function SpeechSettings() {
  const state = useSpeechState();
  const [message, setMessage] = useState("");
  function update(patch: Partial<SpeechPreferences>) {
    setMessage(tts.savePreferences({ ...state.preferences, ...patch }) ? "Đã lưu cài đặt giọng đọc trên thiết bị." : "Chưa lưu được cài đặt. Hãy kiểm tra quyền lưu trữ của trình duyệt.");
  }
  return <section className="card-panel speech-settings" aria-labelledby="speech-settings-title"><h2 id="speech-settings-title">Giọng đọc · Speech</h2><p>Chọn riêng giọng tiếng Anh và tiếng Việt. Danh sách được cập nhật khi thiết bị tải thêm giọng.</p>
    <div className="settings-inline-fields">{(["en-US", "vi-VN"] as const).map((language) => {
      const voices = compatibleVoices(state.voices, language);
      const preferenceKey = language === "en-US" ? "englishVoice" : "vietnameseVoice";
      const selected = state.preferences[preferenceKey];
      const present = voices.some((voice) => voiceId(voice) === selected);
      return <div key={language}><label>{language === "en-US" ? "Giọng tiếng Anh" : "Giọng tiếng Việt"}<select className="input-field" value={present ? selected : ""} onChange={(event) => update({ [preferenceKey]: event.target.value })}><option value="">Tự động · đúng ngôn ngữ</option>{voices.map((voice) => <option key={voiceId(voice)} value={voiceId(voice)}>{voice.name} · {voice.lang}</option>)}</select></label>{!voices.length && <p className="speech-status">Chưa có giọng phù hợp trên thiết bị; bạn có thể thử lại sau khi cài thêm giọng.</p>}{selected && !present && voices.length > 0 && <p className="speech-status">Giọng đã chọn chưa sẵn sàng. Tạm dùng giọng cùng ngôn ngữ.</p>}</div>;
    })}</div>
    <label className="speech-speed">Tốc độ đọc · {state.preferences.rate.toFixed(1)}×<input type="range" min="0.8" max="1.2" step="0.1" value={state.preferences.rate} onChange={(event) => update({ rate: Number(event.target.value) })} /></label>
    <div className="speech-tests"><SpeechButton className="btn-secondary" language="en-US" text="Hello! Welcome to EVOLVE English Learning." label="Test English" /><SpeechButton className="btn-secondary" language="vi-VN" text="Xin chào! Chào mừng bạn đến với EVOLVE." label="Test Vietnamese" /></div>
    {message && <p role="status">{message}</p>}
  </section>;
}
