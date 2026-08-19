"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpenText, Check, Dumbbell, Play, RotateCcw, Volume2, X } from "lucide-react";
import { phonemes, type PhonemeGroup } from "@/lib/ipa";

type Filter = "Tất cả" | PhonemeGroup;

function randomOptions(answer: string) {
  const others = [...phonemes].sort(() => Math.random() - 0.5).filter((item) => item.sound !== answer).slice(0, 3).map((item) => item.sound);
  return [answer, ...others].sort(() => Math.random() - 0.5);
}

export function IpaLab() {
  const [mode, setMode] = useState<"chart" | "practice">("chart");
  const [filter, setFilter] = useState<Filter>("Tất cả");
  const [activeSound, setActiveSound] = useState("iː");
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillSound, setDrillSound] = useState("iː");
  const [options, setOptions] = useState(() => randomOptions("iː"));
  const [choice, setChoice] = useState("");
  const [score, setScore] = useState(0);
  const active = phonemes.find((item) => item.sound === activeSound) || phonemes[0];
  const drill = phonemes.find((item) => item.sound === drillSound) || phonemes[0];
  const visible = useMemo(() => filter === "Tất cả" ? phonemes : phonemes.filter((item) => item.group === filter), [filter]);

  function speak(text: string, rate = 0.72) { if (!("speechSynthesis" in window)) return; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = "en-US"; utterance.rate = rate; window.speechSynthesis.speak(utterance); }
  function answerDrill(sound: string) { if (choice) return; setChoice(sound); if (sound === drill.sound) setScore((value) => value + 1); }
  function nextDrill() { const next = phonemes[Math.floor(Math.random() * phonemes.length)]; setDrillSound(next.sound); setOptions(randomOptions(next.sound)); setChoice(""); setDrillIndex((value) => value + 1); }
  function resetDrill() { setDrillIndex(0); setScore(0); setChoice(""); const next = phonemes[Math.floor(Math.random() * phonemes.length)]; setDrillSound(next.sound); setOptions(randomOptions(next.sound)); }

  return <div className="page-wrap ipa-page">
    <header className="hub-header"><div><p className="eyebrow">Pronunciation Studio · 44 sounds</p><h1>Bảng IPA đầy đủ và phòng luyện riêng.</h1><p>Học 20 nguyên âm và 24 phụ âm tiếng Anh, nghe từ/câu mẫu, xem hướng dẫn khẩu hình rồi luyện nhận diện ngay.</p></div><Link className="btn-primary" href="/practice?skill=speaking">Mở Speaking Lab <ArrowRight size={17} /></Link></header>
    <div className="ipa-mode-switch"><button className={mode === "chart" ? "is-active" : ""} onClick={() => setMode("chart")}><BookOpenText size={18} /> Bảng IPA đầy đủ</button><button className={mode === "practice" ? "is-active" : ""} onClick={() => setMode("practice")}><Dumbbell size={18} /> Luyện nhận diện âm</button></div>

    {mode === "chart" ? <>
      <div className="filter-tabs">{(["Tất cả", "Nguyên âm đơn", "Nguyên âm đôi", "Phụ âm"] as Filter[]).map((item) => <button className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)} key={item}>{item}<small>{item === "Tất cả" ? phonemes.length : phonemes.filter((sound) => sound.group === item).length}</small></button>)}</div>
      <section className="ipa-layout"><div className="phoneme-grid">{visible.map((item) => <button className={active.sound === item.sound ? "is-active" : ""} onClick={() => setActiveSound(item.sound)} key={item.sound}><strong>/{item.sound}/</strong><small>{item.word}</small><i>{item.group}</i></button>)}</div><article className="ipa-focus card-panel"><span className="ipa-label">Âm đang luyện</span><h2>/{active.sound}/</h2><p className="ipa-word">{active.word}</p><button className="sound-button" onClick={() => speak(active.word)} aria-label={`Nghe từ ${active.word}`}><Volume2 size={23} /></button><div className="ipa-guide"><strong>Khẩu hình và cách đặt lưỡi</strong><p>{active.guide}</p></div><div className="mouth-tip"><span>01</span><p><strong>Nghe từ mẫu</strong><small>{active.word} /{active.sound}/</small></p><button onClick={() => speak(active.word)}><Play size={14} /> Nghe</button></div><div className="mouth-tip"><span>02</span><p><strong>Nói trong câu</strong><small>{active.example}</small></p><button onClick={() => speak(active.example, 0.8)}><Play size={14} /> Nghe câu</button></div></article></section>
    </> : <section className="ipa-drill card-panel"><header><div><p className="eyebrow">Ear training</p><h2>Nghe từ và chọn âm IPA chính</h2><p>Không nhìn đáp án trước. Nghe lại nhiều lần rồi chọn một trong bốn âm.</p></div><div><strong>{score}/{drillIndex + (choice ? 1 : 0)}</strong><small>đúng</small></div></header><div className="drill-stage"><button className="drill-listen" onClick={() => speak(drill.word)}><Volume2 size={30} /><span>Nghe từ mẫu</span></button><p>Âm nào xuất hiện nổi bật trong từ bạn vừa nghe?</p><div className="drill-options">{options.map((sound) => { const selected = choice === sound; const correct = sound === drill.sound; return <button className={choice ? correct ? "is-correct" : selected ? "is-wrong" : "" : ""} onClick={() => answerDrill(sound)} key={sound}><span>/{sound}/</span>{choice && (correct ? <Check size={18} /> : selected ? <X size={18} /> : null)}</button>; })}</div>{choice && <div className={`drill-feedback ${choice === drill.sound ? "success" : "error"}`}><strong>{choice === drill.sound ? "Chính xác!" : `Đáp án đúng là /${drill.sound}/`}</strong><p><b>{drill.word}</b> · {drill.example}</p><button className="btn-primary" onClick={nextDrill}>Câu tiếp theo <ArrowRight size={17} /></button></div>}</div><footer><button className="btn-secondary" onClick={resetDrill}><RotateCcw size={16} /> Làm lại điểm</button><span>Bài luyện dùng giọng đọc của trình duyệt; hãy đối chiếu thêm từ điển có audio chuẩn.</span></footer></section>}
  </div>;
}
