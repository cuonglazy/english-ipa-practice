"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { grammarLessons, grammarLevels } from "@/lib/grammar";

const PROGRESS_KEY = "evolve.grammarProgress.v1";

export function GrammarHub() {
  const [filter, setFilter] = useState<(typeof grammarLevels)[number]>("Tất cả");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [exerciseMode, setExerciseMode] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const active = grammarLessons.find((lesson) => lesson.id === activeId);
  const question = active?.exercises[questionIndex];

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try { setProgress(JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? "{}") as Record<string, number>); } catch { setProgress({}); }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const visibleLessons = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("vi");
    return grammarLessons.filter((lesson) => (filter === "Tất cả" || lesson.level === filter) && (!normalized || `${lesson.topic ?? ""} ${lesson.title} ${lesson.description} ${lesson.formula}`.toLocaleLowerCase("vi").includes(normalized)));
  }, [filter, query]);

  function openLesson(id: string) { setActiveId(id); setExerciseMode(false); setDone(false); window.requestAnimationFrame(() => document.querySelector(".grammar-focus")?.scrollIntoView({ behavior: "smooth", block: "center" })); }
  function closeLesson() { setActiveId(null); setExerciseMode(false); setDone(false); }
  function startExercises() { setExerciseMode(true); setQuestionIndex(0); setChoice(""); setScore(0); setDone(false); }
  function chooseAnswer(answer: string) { if (!question || choice) return; setChoice(answer); if (answer === question.answer) setScore((value) => value + 1); }
  function nextQuestion() {
    if (!active) return;
    if (questionIndex >= active.exercises.length - 1) {
      const percent = Math.round((score / active.exercises.length) * 100);
      const nextProgress = { ...progress, [active.id]: Math.max(progress[active.id] ?? 0, percent) };
      setProgress(nextProgress); window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(nextProgress)); setDone(true); return;
    }
    setQuestionIndex((value) => value + 1); setChoice("");
  }

  return <div className="page-wrap grammar-page">
    <header className="hub-header"><div><p className="eyebrow">Grammar Library · A1–C2</p><h1>Grammar Hub</h1><p>Học từng cấu trúc, xem ví dụ rồi hoàn thành bài luyện riêng với giải thích ngay sau mỗi câu.</p></div><label className="hub-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm kiếm ngữ pháp..." aria-label="Tìm bài ngữ pháp" /></label></header>
    <div className="filter-tabs" role="tablist" aria-label="Lọc theo trình độ">{grammarLevels.map((item) => <button className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)} key={item}>{item}<small>{item === "Tất cả" ? grammarLessons.length : grammarLessons.filter((lesson) => lesson.level === item).length}</small></button>)}</div>
    {active && !exerciseMode && <section className={`grammar-focus ${active.accent}`}><button className="focus-close" onClick={closeLesson} aria-label="Đóng bài học">×</button><div><span>{active.level} · {active.topic ? `${active.topic} · ` : ""}{active.exercises.length} câu luyện</span><h2>{active.title}</h2><p>{active.description}</p></div><div className="formula-card"><small>Công thức cốt lõi</small><strong>{active.formula}</strong><p>{active.example}</p></div><button className="btn-primary" onClick={startExercises}>Luyện cấu trúc này <ArrowRight size={17} /></button></section>}
    {active && exerciseMode && <section className="grammar-practice card-panel"><header><button className="grammar-back" onClick={() => setExerciseMode(false)}><ArrowLeft size={16} /> Bài học</button><div><span>{active.level} · {active.title}</span><b>{done ? "Hoàn thành" : `Câu ${questionIndex + 1}/${active.exercises.length}`}</b></div></header>{done ? <div className="grammar-finish"><span>{Math.round((score / active.exercises.length) * 100)}%</span><p className="eyebrow">Kết quả bài luyện</p><h2>{score === active.exercises.length ? "Bạn đã nắm rất chắc cấu trúc này!" : score >= active.exercises.length * .7 ? "Nền tảng tốt, hãy ôn lại câu chưa chắc." : "Hãy xem lại công thức rồi thử thêm lần nữa."}</h2><p>Đúng {score}/{active.exercises.length} câu. Tiến độ tốt nhất đã được lưu trên thiết bị.</p><div><button className="btn-primary" onClick={startExercises}><RotateCcw size={16} /> Làm lại</button><button className="btn-secondary" onClick={closeLesson}>Chọn bài khác</button></div></div> : question && <div className="grammar-question"><div className="grammar-question-progress"><i style={{ width: `${((questionIndex + 1) / active.exercises.length) * 100}%` }} /></div><p className="eyebrow">Chọn đáp án đúng</p><h2>{question.prompt}</h2><div className="grammar-answer-grid">{question.choices.map((answer, index) => { const answered = Boolean(choice); const correct = answer === question.answer; const selected = answer === choice; return <button className={answered ? correct ? "is-correct" : selected ? "is-wrong" : "" : ""} disabled={answered} onClick={() => chooseAnswer(answer)} key={answer}><span>{String.fromCharCode(65 + index)}</span><b>{answer}</b>{answered && correct ? <Check size={18} /> : answered && selected ? <X size={18} /> : null}</button>; })}</div>{choice && <div className={`grammar-explanation ${choice === question.answer ? "success" : "error"}`}><div>{choice === question.answer ? <Check size={18} /> : <X size={18} />}</div><p><strong>{choice === question.answer ? "Chính xác" : `Đáp án đúng: ${question.answer}`}</strong><span>{question.explanation}</span></p><button className="btn-primary" onClick={nextQuestion}>{questionIndex === active.exercises.length - 1 ? "Xem kết quả" : "Câu tiếp theo"} <ArrowRight size={16} /></button></div>}</div>}</section>}
    {!exerciseMode && <section className="grammar-grid" aria-live="polite">{visibleLessons.map((lesson) => { const lessonProgress = progress[lesson.id] ?? 0; return <article className={`grammar-card ${lesson.accent}`} key={lesson.id}><div className="grammar-card-top"><span>{lesson.level}{lesson.topic ? ` · ${lesson.topic}` : ""}</span><i>{lessonProgress ? "◷" : "✦"}</i></div><h2>{lesson.title}</h2><p>{lesson.description}</p><div className="grammar-card-meta"><span>{lesson.exercises.length} câu luyện</span><span>{lesson.formula}</span></div><div className="grammar-progress"><small>Tiến độ tốt nhất</small><b>{lessonProgress}%</b><div><i style={{ width: `${lessonProgress}%` }} /></div></div><button onClick={() => openLesson(lesson.id)}>{lessonProgress ? "Học lại" : "Vào học ngay"}<span>→</span></button></article>; })}{!visibleLessons.length && <div className="hub-empty"><strong>Không tìm thấy bài phù hợp.</strong><p>Hãy thử từ khóa hoặc trình độ khác.</p></div>}</section>}
  </div>;
}
