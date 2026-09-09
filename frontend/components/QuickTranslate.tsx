"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookmarkPlus, Check, Languages, Search, Trash2, X } from "lucide-react";
import { isEnglishWord, MAX_DICTIONARY_WORD_LENGTH, MAX_LOOKUP_LENGTH, selectedLookupText } from "@/lib/lookup/core";
import { createLookupStorage, SAVED_WORD_CAP, type LookupStorage } from "@/lib/lookup/storage";
import type { DictionaryEntry, LookupLanguage, RecentLookup, SavedWord } from "@/lib/lookup/types";
import { useLearningViewport } from "@/components/ui/LearningChrome";
import { SpeechButton } from "@/components/SpeechButton";
import { tts } from "@/lib/speech/tts";
import { AiGatewayError } from "@/lib/learning/aiClient";

function DictionaryAudio({ entry, onError }: { entry: DictionaryEntry; onError: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => { const element = audio.current; return () => { element?.pause(); }; }, []);
  return <audio ref={audio} controls preload="none" src={entry.audioUrl} aria-label={`Nghe phát âm ${entry.word}`} onPlay={(event) => tts.playProviderAudio(event.currentTarget)} onError={onError} />;
}

export interface LookupOpenRequest { id: number; text?: string; }

export function QuickTranslate({ request, ownerId, onClose }: { request: LookupOpenRequest | null; ownerId: string; onClose: () => void }) {
  const dialog = useLearningViewport<HTMLDialogElement>(Boolean(request));
  const input = useRef<HTMLTextAreaElement>(null);
  const storage = useRef<LookupStorage>(createLookupStorage(null));
  const inFlight = useRef(false);
  const generation = useRef(0);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<LookupLanguage>("en");
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [translation, setTranslation] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [recent, setRecent] = useState<RecentLookup[]>([]);
  const [words, setWords] = useState<SavedWord[]>([]);
  const [view, setView] = useState<"lookup" | "saved">("lookup");
  const wordLookup = language === "en" && isEnglishWord(query.trim());

  useEffect(() => {
    let store: Storage | null = null;
    try { store = window.localStorage; } catch { /* The sheet still works without storage. */ }
    storage.current = createLookupStorage(store, ownerId);
    generation.current += 1;
    const frame = requestAnimationFrame(() => {
      setRecent(storage.current.recent()); setWords(storage.current.words());
      setEntry(null); setTranslation(""); setQuery(""); setMessage("");
    });
    return () => { cancelAnimationFrame(frame); generation.current += 1; };
  }, [ownerId]);

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    if (!request) { sheet.close(); return; }
    if (!sheet.open) sheet.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      setRecent(storage.current.recent()); setWords(storage.current.words());
      if (request.text) {
        generation.current += 1;
        setQuery(request.text); setLanguage(/[^\u0000-\u007f]/.test(request.text.replace(/[’“”…—–]/g, "")) ? "vi" : "en");
        setEntry(null); setTranslation(""); setMessage("");
      }
      setView("lookup"); input.current?.focus();
    });
    return () => { cancelAnimationFrame(frame); document.body.style.overflow = previousOverflow; };
  }, [request, dialog]);

  function editQuery(value: string, nextLanguage = language) {
    generation.current += 1;
    setQuery(value); setLanguage(nextLanguage); setEntry(null); setTranslation(""); setMessage("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const text = selectedLookupText(query);
    if (!text) { setMessage(`Nhập từ hoặc câu ngắn, tối đa ${MAX_LOOKUP_LENGTH} ký tự.`); return; }
    if (language === "en" && text.length > MAX_DICTIONARY_WORD_LENGTH && /^[a-z]+(?:['’\-][a-z]+)*$/i.test(text)) {
      setMessage(`Từ đơn tiếng Anh tối đa ${MAX_DICTIONARY_WORD_LENGTH} ký tự.`); return;
    }
    inFlight.current = true;
    const version = ++generation.current;
    setLoading(true); setMessage(""); setEntry(null); setTranslation("");
    try {
      const { lookupProvider, translationProvider } = await import("@/lib/lookup/providers");
      if (language === "en" && isEnglishWord(text)) {
        const result = await lookupProvider.lookup(text);
        if (version !== generation.current) return;
        if (!result) { setMessage("Không tìm thấy từ này."); return; }
        setEntry(result);
      } else {
        const result = await translationProvider.translate({ operation: "translation", text, sourceLanguage: language, targetLanguage: language === "en" ? "vi" : "en" });
        if (version !== generation.current) return;
        setTranslation(result.translation);
      }
      if (!storage.current.record(text, language)) setMessage("Đã tra xong, nhưng trình duyệt chưa lưu được lịch sử.");
      setRecent(storage.current.recent());
    } catch (error) {
      if (version === generation.current) setMessage(wordLookup
        ? "Từ điển tạm thời không khả dụng. Hãy thử lại sau."
        : error instanceof AiGatewayError && error.code === "AI_RATE_LIMITED"
          ? "Bạn đã gửi nhiều yêu cầu dịch. Đợi một phút rồi thử lại nhé."
          : error instanceof AiGatewayError && error.code === "AI_TIMEOUT"
            ? "Bản dịch mất nhiều thời gian hơn dự kiến. Hãy thử lại."
            : error instanceof AiGatewayError && error.code === "INVALID_REQUEST"
              ? "Nội dung chưa phù hợp để dịch. Hãy nhập một câu ngắn hơn."
              : "Dịch câu tạm chưa khả dụng. Hãy thử lại sau; bạn vẫn có thể tra từ đơn và tiếp tục học.");
    } finally { inFlight.current = false; setLoading(false); }
  }

  function saveWord() {
    if (!entry) return;
    if (storage.current.save(entry)) { setWords(storage.current.words()); setMessage("Đã lưu vào My Words trên thiết bị này."); }
    else setMessage(words.length >= SAVED_WORD_CAP ? "Danh sách đã đủ 200 từ. Xóa bớt từ trước khi lưu thêm nhé." : "Trình duyệt chưa lưu được từ. Kiểm tra quyền lưu trữ rồi thử lại.");
  }

  const saved = entry && words.some((word) => word.id === entry.id);
  return <dialog ref={dialog} className="quick-translate lookup-v3" aria-labelledby="lookup-title" onCancel={onClose} onClose={onClose} onClick={(event) => { if (event.target === dialog.current) { const rect = dialog.current.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <header className="lookup-header"><div><span className="eyebrow">Quick Translate</span><h2 id="lookup-title"><Languages size={22} /> Tra từ & dịch nhanh</h2></div><button className="lookup-icon-button" onClick={onClose} aria-label="Đóng tra cứu"><X size={21} /></button></header>
    <div className="lookup-body">{request && <>
      <p className="lookup-note">Đóng tra cứu để tiếp tục đúng chỗ đang học.</p>
      <div className="lookup-tabs" role="group" aria-label="Tra cứu và từ đã lưu"><button aria-pressed={view === "lookup"} onClick={() => setView("lookup")}>Tra cứu</button><button aria-pressed={view === "saved"} onClick={() => { setView("saved"); setMessage(""); }}>Từ đã lưu · {words.length}</button></div>
      {view === "lookup" ? <>
        <form aria-busy={loading} onSubmit={(event) => void submit(event)}>
          <label htmlFor="lookup-direction">Chiều dịch</label>
          <select id="lookup-direction" className="input-field" value={language} disabled={loading} onChange={(event) => editQuery(query, event.target.value as LookupLanguage)}><option value="en">Tiếng Anh → Tiếng Việt</option><option value="vi">Tiếng Việt → Tiếng Anh</option></select>
          <label htmlFor="lookup-query">Từ, cụm từ hoặc câu ngắn</label>
          <textarea ref={input} id="lookup-query" value={query} maxLength={MAX_LOOKUP_LENGTH} rows={2} onChange={(event) => editQuery(event.target.value)} placeholder="Ví dụ: family hoặc How are you?" aria-describedby="lookup-help" />
          <div className="lookup-submit"><small>{query.length}/{MAX_LOOKUP_LENGTH}</small><button className="btn-primary" type="submit" disabled={loading || !query.trim()}><Search size={17} />{loading ? "Đang tra cứu…" : wordLookup ? "Tra từ" : "Dịch"}</button></div>
          <p id="lookup-help" className="lookup-note">Từ đơn tiếng Anh được tra trong thư viện EVOLVE trước. Dịch câu chỉ chạy khi bạn bấm Dịch.</p>
        </form>
        {loading && <p role="status" className="lookup-message">Đang tìm nghĩa phù hợp…</p>}
        {message && <p role="status" className="lookup-message">{message}<small>Bạn có thể tiếp tục học mà không cần đóng bài.</small></p>}
        {translation && <section className="lookup-result" aria-label="Bản dịch"><small>Bản dịch tham khảo · {language === "en" ? "Tiếng Việt" : "Tiếng Anh"}</small><p lang={language === "en" ? "vi" : "en"}>{translation}</p><SpeechButton className="btn-secondary" text={translation} language={language === "en" ? "vi-VN" : "en-US"} label="Nghe bản dịch" /></section>}
        {entry && <section className="lookup-result" aria-label="Kết quả tra từ"><h3 lang="en">{entry.word}</h3><div className="lookup-pronunciation">{entry.phonetic && <p>{entry.phonetic}</p>}{entry.audioUrl ? <DictionaryAudio key={entry.audioUrl} entry={entry} onError={() => setMessage("Chưa phát được âm thanh từ nguồn này. Nghĩa của từ vẫn ở bên dưới.")} /> : <SpeechButton className="btn-secondary" text={entry.word} language="en-US" label="Nghe phát âm" />}</div>{entry.meaningVi && <div className="lookup-meaning"><p><strong>{entry.meaningVi}</strong></p><SpeechButton className="btn-secondary" text={entry.meaningVi} language="vi-VN" label="Nghe nghĩa tiếng Việt" /></div>}
          {entry.senses.map((sense, index) => <div className="lookup-sense" key={index}>{sense.partOfSpeech && <small lang="en">{sense.partOfSpeech}</small>}{sense.definition && <p lang="en">{sense.definition}</p>}{sense.example && <blockquote lang="en">{sense.example}</blockquote>}</div>)}
          {entry.synonyms.length > 0 && <p>Đồng nghĩa: <span lang="en">{entry.synonyms.join(", ")}</span></p>}{entry.antonyms.length > 0 && <p>Trái nghĩa: <span lang="en">{entry.antonyms.join(", ")}</span></p>}
          <p className="lookup-note">Nguồn: {entry.source.provider === "evolve-v2" ? "EVOLVE Vocabulary V2" : "Free Dictionary API"}{entry.source.url && <> · <a href={entry.source.url} target="_blank" rel="noreferrer">Xem nguồn</a></>}{entry.source.license && <> · {entry.source.licenseUrl ? <a href={entry.source.licenseUrl} target="_blank" rel="noreferrer">{entry.source.license}</a> : entry.source.license}</>}</p>
          <button className="btn-secondary" onClick={saveWord} disabled={Boolean(saved)}>{saved ? <Check size={17} /> : <BookmarkPlus size={17} />}{saved ? "Đã lưu" : "+ Lưu vào My Words"}</button>
        </section>}
        <section className="lookup-recents"><div className="lookup-list-heading"><h3>Tra gần đây</h3>{recent.length > 0 && <button className="lookup-text-button" onClick={() => { if (storage.current.clearRecent()) setRecent([]); else setMessage("Chưa xóa được lịch sử. Hãy thử lại."); }}>Xóa lịch sử</button>}</div>{recent.length === 0 ? <p className="lookup-note">Chưa có lần tra nào. Thử một từ ngắn như “family” nhé.</p> : <ul>{recent.map((item) => <li key={item.id}><button onClick={() => { editQuery(item.query, item.sourceLanguage); input.current?.focus(); }}><span>{item.query}</span><small>{item.sourceLanguage === "en" ? "Anh → Việt" : "Việt → Anh"}</small></button></li>)}</ul>}</section>
      </> : <section className="lookup-saved"><h3>My Words</h3><p className="lookup-note">Lưu trên thiết bị này. Tra hoặc lưu từ chưa được tính là đã học.</p>{message && <p role="status" className="lookup-message">{message}</p>}{!words.length ? <p>Bạn chưa lưu từ nào. Tra một từ rồi chọn “Lưu vào My Words”.</p> : <ul>{words.map((word) => <li key={word.id}><button className="lookup-saved-open" onClick={() => { editQuery(word.entry.word, "en"); setEntry(word.entry); setView("lookup"); }}><strong>{word.entry.word}</strong><small>{word.entry.meaningVi ?? word.entry.senses[0]?.definition ?? "Mở nghĩa đã lưu"}</small></button><button className="lookup-icon-button" aria-label={`Xóa từ ${word.entry.word}`} onClick={() => { if (storage.current.remove(word.id)) setWords(storage.current.words()); else setMessage("Chưa xóa được từ. Hãy thử lại."); }}><Trash2 size={16} /></button></li>)}</ul>}</section>}
    </>}</div>
  </dialog>;
}
