"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Brain, ChevronLeft, ChevronRight, Grid2X2, Mic2, Play, SpellCheck, Volume2 } from "lucide-react";
import { isSentenceItem, loadCatalog, normalizeAnswer, shuffle, skillDefinitions, topicsForSkill, type LearningItem, type SkillId } from "@/lib/catalog";
import { addPracticeResult, getCurrentUser, getProfile } from "@/lib/storage";
import { SkillIcon } from "@/components/SkillIcon";
import { cefrLevels, type CefrLevel } from "@/lib/roadmap";

type Feedback = { type: "success" | "error" | "hint"; message: string } | null;
type PracticeMode = "flashcards" | "matching" | "spelling" | "quiz";
interface SpeechRecognitionLike { lang: string; interimResults: boolean; maxAlternatives: number; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; }
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
const ALL_TOPICS = "all-topics";

const practiceModes = [
  { id: "flashcards" as const, label: "Flashcards", description: "Lật thẻ và tự đánh giá", icon: BookOpen },
  { id: "matching" as const, label: "Matching", description: "Ghép từ với ý nghĩa", icon: Grid2X2 },
  { id: "spelling" as const, label: "Spelling", description: "Nghe/nhìn và viết lại", icon: SpellCheck },
  { id: "quiz" as const, label: "Quiz", description: "Chọn đáp án nhanh", icon: Brain },
];

const topicCounts: Record<string, number> = { "daily-life": 300, dreams: 257, education: 217, family: 213, food: 228, health: 233, hobbies: 274, jobs: 100, nature: 100, technology: 163, travel: 157, daily: 207, "wh-question": 194, conditional: 220, wish: 200 };

function itemAnswer(item: LearningItem, skill: SkillId) { if (skill === "reading") return item.meaning; return isSentenceItem(item) ? item.sentence : item.word; }
function itemPrompt(item: LearningItem, skill: SkillId) { if (skill === "reading" && isSentenceItem(item)) return item.sentence; if (skill === "writing" || skill === "vocabulary") return item.meaning; return isSentenceItem(item) ? item.sentence : item.word; }

export function PracticeLab() {
  const [skill, setSkill] = useState<SkillId>("listening");
  const [topic, setTopic] = useState(ALL_TOPICS);
  const [items, setItems] = useState<LearningItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [attempts, setAttempts] = useState(3);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [finalized, setFinalized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [questionNumber, setQuestionNumber] = useState(1);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [level, setLevel] = useState<CefrLevel>("A1");
  const [mode, setMode] = useState<PracticeMode>("quiz");
  const [started, setStarted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [showMoreItems, setShowMoreItems] = useState(false);
  const [topicSelected, setTopicSelected] = useState(false);
  const topicCarouselRef = useRef<HTMLDivElement>(null);
  const topicDrag = useRef({ active: false, moved: false, startX: 0, scrollLeft: 0, pointerId: -1 });

  const availableTopics = useMemo(() => topicsForSkill(skill), [skill]);
  const current = items[currentIndex];
  const definition = skillDefinitions.find((item) => item.id === skill)!;
  const topicDefinition = topic === ALL_TOPICS
    ? { value: ALL_TOPICS, label: "Random · tất cả chủ đề", description: "Nội dung được trộn từ toàn bộ thư viện", image: "sprite-0" }
    : availableTopics.find((item) => item.value === topic) ?? availableTopics[0];

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setSignedIn(Boolean(getCurrentUser()));
      setLevel(getProfile().currentLevel);
      const requested = new URLSearchParams(window.location.search).get("skill") as SkillId | null;
      if (requested && skillDefinitions.some((item) => item.id === requested)) {
        setLoading(true);
        setSkill(requested);
        setTopic(ALL_TOPICS);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const resetQuestion = useCallback((nextItems: LearningItem[], previousIndex = -1) => {
    if (!nextItems.length) return;
    let nextIndex = Math.floor(Math.random() * nextItems.length);
    if (nextItems.length > 1 && nextIndex === previousIndex) nextIndex = (nextIndex + 1) % nextItems.length;
    setCurrentIndex(nextIndex); setAnswer(""); setAttempts(3); setFeedback(null); setFinalized(false); setRevealed(false);
  }, []);

  useEffect(() => {
    let active = true;
    const topicIds = topic === ALL_TOPICS ? topicsForSkill(skill).map((item) => item.value) : [topic];
    Promise.all(topicIds.map((topicId) => loadCatalog(skill, topicId, level)))
      .then((catalogs) => { if (!active) return; const catalog = shuffle(catalogs.flat()); setItems(catalog); setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(catalog); })
      .catch((error: Error) => { if (active) setLoadError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [skill, topic, level, resetQuestion]);

  const modeOptions = useMemo(() => {
    if (!current) return [];
    const answerFor = (item: LearningItem) => mode === "matching" || skill === "speaking" || skill === "reading" ? item.meaning : itemAnswer(item, skill);
    const distractors = shuffle(items.filter((item) => item !== current)).slice(0, 3).map(answerFor);
    return shuffle([answerFor(current), ...distractors]);
  }, [current, items, mode, skill]);

  function playModel() {
    if (!current || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(isSentenceItem(current) ? current.sentence : current.word);
    utterance.lang = getProfile().dialect;
    utterance.rate = skill === "listening" ? 0.88 : 0.78;
    window.speechSynthesis.speak(utterance);
  }

  function saveResult(candidate: string, correct: boolean, points: number) {
    if (!current) return;
    const correctAnswer = mode === "matching" || skill === "speaking" || skill === "reading" ? current.meaning : itemAnswer(current, skill);
    addPracticeResult({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, skill, topic, prompt: itemPrompt(current, skill), userAnswer: candidate, correctAnswer, correct, points, createdAt: Date.now() });
  }

  function evaluate(candidate = answer) {
    if (!current || finalized || !candidate.trim()) { if (!candidate.trim()) setFeedback({ type: "hint", message: "Hãy nhập hoặc chọn câu trả lời trước." }); return; }
    const expected = mode === "matching" || skill === "speaking" || skill === "reading" ? current.meaning : itemAnswer(current, skill);
    const correct = normalizeAnswer(candidate) === normalizeAnswer(expected);
    if (correct) {
      const points = attempts === 3 ? 100 : attempts === 2 ? 70 : 40;
      setFinalized(true); setSessionCorrect((value) => value + 1); setSessionPoints((value) => value + points); setFeedback({ type: "success", message: `Chính xác! +${points} XP` }); saveResult(candidate, true, points); return;
    }
    if (attempts > 1) { const left = attempts - 1; setAttempts(left); setFeedback({ type: "error", message: `Chưa đúng. Bạn còn ${left} lượt thử.` }); return; }
    setAttempts(0); setFinalized(true); setFeedback({ type: "error", message: `Đáp án đúng: ${expected}` }); saveResult(candidate, false, 0);
  }

  function nextQuestion() { if (questionNumber >= 10) { setSessionDone(true); return; } setQuestionNumber((value) => value + 1); resetQuestion(items, currentIndex); }
  function restartSession() { setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(items, currentIndex); }
  function chooseSkill(nextSkill: SkillId) { setLoading(true); setLoadError(""); setSkill(nextSkill); }
  function chooseLibrarySkill(nextSkill: SkillId) { chooseSkill(nextSkill); setTopic(ALL_TOPICS); setTopicSelected(false); }
  function chooseTopic(nextTopic: string) { setLoading(true); setLoadError(""); setTopic(nextTopic); }
  function beginPractice() { setStarted(true); setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(items); }
  function rateFlashcard(remembered: boolean) { if (!current || finalized) return; const points = remembered ? 60 : 0; setFinalized(true); if (remembered) { setSessionCorrect((value) => value + 1); setSessionPoints((value) => value + points); } saveResult(remembered ? "Đã nhớ" : "Cần ôn lại", remembered, points); }

  function scrollTopics(direction: -1 | 1) {
    const carousel = topicCarouselRef.current;
    if (!carousel) return;
    carousel.scrollBy({ left: direction * Math.max(300, carousel.clientWidth * 0.72), behavior: "smooth" });
  }

  function startTopicDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    topicDrag.current = { active: true, moved: false, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft, pointerId: event.pointerId };
  }

  function moveTopicDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!topicDrag.current.active) return;
    const distance = event.clientX - topicDrag.current.startX;
    if (Math.abs(distance) > 10 && !topicDrag.current.moved) {
      topicDrag.current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!topicDrag.current.moved) return;
    event.preventDefault();
    event.currentTarget.scrollLeft = topicDrag.current.scrollLeft - distance;
  }

  function endTopicDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!topicDrag.current.active) return;
    topicDrag.current.active = false;
    if (event.currentTarget.hasPointerCapture(topicDrag.current.pointerId)) event.currentTarget.releasePointerCapture(topicDrag.current.pointerId);
  }

  function openTopic(nextTopic: string) {
    if (topicDrag.current.moved) { topicDrag.current.moved = false; return; }
    chooseTopic(nextTopic);
    setTopicSelected(true);
  }

  function returnToLibrary() { setTopicSelected(false); setTopic(ALL_TOPICS); setLoading(true); }

  function startRecording() {
    const speechWindow = window as typeof window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) { setFeedback({ type: "hint", message: "Trình duyệt này chưa hỗ trợ nhận diện giọng nói. Bạn vẫn có thể nhập câu đã nói để kiểm tra." }); return; }
    const recognition = new Recognition();
    recognition.lang = getProfile().dialect; recognition.interimResults = false; recognition.maxAlternatives = 1;
    recognition.onresult = (event) => { const transcript = event.results[0][0].transcript; setAnswer(transcript); setIsRecording(false); evaluate(transcript); };
    recognition.onerror = () => { setIsRecording(false); setFeedback({ type: "error", message: "Không nhận được giọng nói. Hãy thử lại ở nơi yên tĩnh hơn." }); };
    recognition.onend = () => setIsRecording(false);
    setIsRecording(true); recognition.start();
  }

  if (!started && !topicSelected) return <div className="page-wrap practice-browser skill-lab-home">
    <header className="skill-lab-heading"><div><p className="eyebrow">Skill Lab</p><h1>Học theo kỹ năng, luyện theo chủ đề.</h1><p>Chọn một chủ đề để mở lộ trình riêng hoặc bắt đầu ngay để hệ thống trộn nội dung từ toàn bộ thư viện.</p></div><label className="level-compact">Trình độ<select className="input-field" value={level} onChange={(event) => { setLoading(true); setLevel(event.target.value as CefrLevel); }}>{cefrLevels.map((item) => <option value={item} key={item}>{item}</option>)}</select></label></header>
    <nav className="skill-pill-tabs" aria-label="Choose a learning skill">{skillDefinitions.map((item) => <button className={skill === item.id ? "is-active" : ""} onClick={() => chooseLibrarySkill(item.id)} key={item.id} style={{ "--skill-color": item.color } as React.CSSProperties}><SkillIcon skill={item.id} size={15} /><span>{item.label}</span></button>)}<a href="/grammar"><span>⚡</span> Grammar</a></nav>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Explore topics</p><h2>Chủ đề từ vựng phổ biến</h2></div><button className="catalog-view-all" onClick={() => setShowAllTopics((value) => !value)}>{showAllTopics ? "Thu gọn" : "Xem tất cả"}</button></div><div className="topic-carousel-shell">{!showAllTopics && <button className="topic-carousel-arrow is-previous" onClick={() => scrollTopics(-1)} aria-label="Xem chủ đề phía trước"><ChevronLeft size={20} /></button>}<div ref={topicCarouselRef} className={`topic-card-grid ${showAllTopics ? "is-expanded" : "is-carousel"}`} onPointerDown={showAllTopics ? undefined : startTopicDrag} onPointerMove={showAllTopics ? undefined : moveTopicDrag} onPointerUp={showAllTopics ? undefined : endTopicDrag} onPointerCancel={showAllTopics ? undefined : endTopicDrag}>{availableTopics.map((item) => <button className={`topic-cover has-image ${item.image}`} onClick={() => openTopic(item.value)} key={item.value}><span className="topic-cover-image" /><span className="topic-cover-content"><small>{topicCounts[item.value] ?? 100} từ · {level}</small><strong>{item.label}</strong><i>{item.description}</i><span><b style={{ width: `${Math.min(100, 35 + (topicCounts[item.value] ?? 100) / 5)}%` }} /></span></span></button>)}</div>{!showAllTopics && <button className="topic-carousel-arrow is-next" onClick={() => scrollTopics(1)} aria-label="Xem thêm chủ đề"><ChevronRight size={20} /></button>}</div></section>
    <section className="practice-catalog-section latest-learning-section"><div className="section-heading"><div><p className="eyebrow">Latest learning set</p><h2>{skill === "vocabulary" ? "Từ vựng mới nhất" : `Nội dung ${definition.shortLabel} mới nhất`}</h2></div><p>{loading ? "Đang chuẩn bị..." : `${items.length} nội dung từ tất cả chủ đề`}</p></div><div className="vocabulary-preview-list">{loading ? <div className="loading-state compact-loading"><span /><p>Đang chuẩn bị dữ liệu {level}...</p></div> : items.slice(0, showMoreItems ? 6 : 2).map((item) => <article key={`${isSentenceItem(item) ? item.sentence : item.word}-${item.meaning}`}><span><SkillIcon skill={skill} size={16} /></span><p><strong>{isSentenceItem(item) ? item.sentence : item.word}</strong><small>{item.ipa} · {item.meaning}</small></p><b>{item.level}</b></article>)}</div>{items.length > 2 && <button className="catalog-show-more" onClick={() => setShowMoreItems((value) => !value)}>{showMoreItems ? "Ẩn bớt" : "Hiển thị thêm"}</button>}</section>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Practice modes</p><h2>Chế độ luyện tập</h2></div><p>Chọn cách bạn muốn ghi nhớ nội dung.</p></div><div className="practice-mode-grid">{practiceModes.map((item) => { const Icon = item.icon; return <button className={mode === item.id ? "is-active" : ""} onClick={() => setMode(item.id)} key={item.id}><span><Icon size={21} /></span><strong>{item.label}</strong><small>{item.description}</small></button>; })}</div><div className="practice-launch random-launch"><p><strong>{definition.label} · Random tất cả chủ đề · {level}</strong><span>{practiceModes.find((item) => item.id === mode)?.description}</span></p><button className="btn-primary" onClick={beginPractice} disabled={loading || !items.length}>Bắt đầu luyện <Play size={16} /></button></div></section>
  </div>;

  if (!started) { const selectedTopic = availableTopics.find((item) => item.value === topic) ?? availableTopics[0]; return <div className="page-wrap practice-browser">
    <button className="practice-back" onClick={returnToLibrary}><ArrowLeft size={15} /> Quay lại thư viện chủ đề</button>
    <section className={`topic-detail-hero has-image ${selectedTopic.image}`}><span className="topic-cover-image" /><div><p className="eyebrow">{level} learning collection</p><h1>{selectedTopic.label}</h1><p>{selectedTopic.description}. Học xuyên suốt bằng Từ vựng, Nghe, Nói, Đọc và Viết.</p></div><label className="level-compact">Trình độ<select className="input-field" value={level} onChange={(event) => { setLoading(true); setLevel(event.target.value as CefrLevel); }}>{cefrLevels.map((item) => <option value={item} key={item}>{item}</option>)}</select></label></section>
    <div className="skill-tabs topic-skill-tabs" role="tablist" aria-label="Chọn nội dung học">{skillDefinitions.map((item) => <button className={skill === item.id ? "is-active" : ""} onClick={() => chooseSkill(item.id)} key={item.id} style={{ "--skill-color": item.color } as React.CSSProperties}><span><SkillIcon skill={item.id} size={19} /></span><b>{item.shortLabel}</b><small>{item.label}</small></button>)}</div>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">{definition.label} preview</p><h2>{skill === "vocabulary" ? "Từ vựng mới" : `Nội dung luyện ${definition.shortLabel}`}</h2></div><p>{loading ? "Đang phân loại..." : `${items.length} mục phù hợp ${level}`}</p></div><div className="vocabulary-preview-list">{loading ? <div className="loading-state"><span /><p>Đang chuẩn bị dữ liệu {level}...</p></div> : items.slice(0, 4).map((item) => <article key={isSentenceItem(item) ? item.sentence : item.word}><span>{skill === "vocabulary" ? "V" : definition.icon}</span><p><strong>{isSentenceItem(item) ? item.sentence : item.word}</strong><small>{item.ipa} · {item.meaning}</small></p><b>{item.level}</b></article>)}</div></section>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Practice modes</p><h2>Chọn cách ghi nhớ</h2></div><p>Mỗi chế độ tạo một cách tương tác khác nhau.</p></div><div className="practice-mode-grid">{practiceModes.map((item) => { const Icon = item.icon; return <button className={mode === item.id ? "is-active" : ""} onClick={() => setMode(item.id)} key={item.id}><span><Icon size={21} /></span><strong>{item.label}</strong><small>{item.description}</small></button>; })}</div><div className="practice-launch"><p><strong>{definition.label} · {selectedTopic.label} · {level}</strong><span>{practiceModes.find((item) => item.id === mode)?.description}</span></p><button className="btn-primary" onClick={beginPractice} disabled={loading || !items.length}>Bắt đầu luyện <Play size={16} /></button></div></section>
  </div>; }

  if (sessionDone) return <div className="page-wrap narrow-page"><section className="session-finish card-panel"><span className="finish-mark">✓</span><p className="eyebrow">Hoàn thành phiên học</p><h1>{sessionCorrect >= 8 ? "Một phiên học rất tốt!" : "Bạn đã hoàn thành 10 câu."}</h1><p>{signedIn ? "Kết quả đã được lưu vào Ôn tập và Tiến độ của tài khoản." : "Bạn đã học xong ở chế độ khách nên kết quả phiên này không được lưu."}</p><div className="finish-stats"><span><strong>{sessionCorrect}/10</strong><small>câu đúng</small></span><span><strong>{sessionPoints}</strong><small>XP phiên này</small></span></div><div className="finish-actions"><button className="btn-primary" onClick={restartSession}>Học thêm 10 câu</button><button className="btn-secondary" onClick={() => { setSessionDone(false); setStarted(false); }}>Đổi nội dung</button>{signedIn ? <a className="btn-secondary" href="/review">Xem câu sai</a> : <a className="btn-secondary" href="/login?next=/practice">Đăng nhập để lưu</a>}</div></section></div>;

  return (
    <div className="page-wrap practice-page">
      <header className="page-heading compact-heading"><div><button className="practice-back" onClick={() => setStarted(false)}><ArrowLeft size={15} /> Đổi nội dung</button><p className="eyebrow">Practice Lab · {level}</p><h1>{practiceModes.find((item) => item.id === mode)?.label}: {topicDefinition.label}</h1><p>Mỗi phiên 10 câu · {definition.label} · dữ liệu đã lọc theo {level}.</p></div>{!signedIn && <a className="status-pill" href="/login?next=/practice"><span className="live-dot" /> Chế độ khách · không lưu</a>}</header>
      <div className="skill-tabs" role="tablist" aria-label="Chọn kỹ năng">
        {skillDefinitions.map((item) => <button className={skill === item.id ? "is-active" : ""} onClick={() => chooseSkill(item.id)} key={item.id} style={{ "--skill-color": item.color } as React.CSSProperties}><span><SkillIcon skill={item.id} size={19} /></span><b>{item.shortLabel}</b><small>{item.label}</small></button>)}
      </div>
      <section className="practice-layout">
        <aside className="practice-settings card-panel"><p className="eyebrow">Thiết lập phiên</p><label>Chủ đề<select className="input-field" value={topic} onChange={(event) => chooseTopic(event.target.value)}><option value={ALL_TOPICS}>Random · tất cả chủ đề</option>{availableTopics.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label><div className="session-meta"><span><small>Kỹ năng</small><strong>{definition.label}</strong></span><span><small>Quy mô</small><strong>10 câu</strong></span><span><small>Lượt thử</small><strong>3 / câu</strong></span></div><div className="tip-box"><b>Mục tiêu thật</b><p>{definition.description}</p></div></aside>
        <div className="practice-workspace">
          <div className="question-progress"><span>Câu {questionNumber} / 10</span><div><i style={{ width: `${questionNumber * 10}%` }} /></div><b>{sessionPoints} XP</b></div>
          <article className="question-card card-panel">
            {loading && <div className="loading-state"><span /><p>Đang chuẩn bị nội dung...</p></div>}
            {loadError && <div className="empty-state"><h2>Chưa tải được bài học</h2><p>{loadError}</p></div>}
            {!loading && !loadError && current && <>
              <div className="question-label"><span style={{ background: definition.color }}><SkillIcon skill={skill} size={20} /></span><p><small>{definition.label} · {current.level}</small><strong>{mode === "flashcards" ? "Ghi nhớ chủ động" : mode === "matching" ? "Ghép với ý nghĩa phù hợp" : mode === "quiz" ? "Chọn đáp án đúng" : skill === "listening" ? "Nghe và viết lại" : "Viết đáp án chính xác"}</strong></p></div>
              {mode === "flashcards" ? <div className="flashcard-stage"><div className={`flashcard-shell ${revealed ? "is-flipped" : ""}`}><article className="flashcard-face flashcard-front"><span className={`flashcard-topic-art has-image ${topicDefinition.image}`}><i className="topic-cover-image" /></span><small>{current.level} · {topicDefinition.label}</small><h2>{isSentenceItem(current) ? current.sentence : current.word}</h2><p>{current.ipa}</p><button className="sound-button" onClick={playModel} aria-label="Nghe phát âm"><Volume2 size={20} /></button></article><article className="flashcard-face flashcard-back"><small>Ý nghĩa & ngữ cảnh</small><h3>{current.meaning}</h3><p>{current.examples?.[0] || "Hãy tự đặt một câu với từ này."}</p><span><Brain size={17} /> Đọc to từ này, liên tưởng hình ảnh và nhắc lại câu ví dụ.</span></article></div><div className="flashcard-actions">{revealed ? <><button className="btn-secondary" onClick={() => rateFlashcard(false)} disabled={finalized}>Chưa nhớ</button><button className="btn-primary" onClick={() => rateFlashcard(true)} disabled={finalized}>Đã nhớ · +60 XP</button></> : <button className="btn-primary" onClick={() => setRevealed(true)}>Lật thẻ để khám phá</button>}</div></div> : <>{skill === "vocabulary" && <div className="vocabulary-stage"><span>{mode === "matching" ? "Word to meaning" : "Meaning to word"}</span><h2>{mode === "matching" ? itemAnswer(current, skill) : current.meaning}</h2><p>{mode === "matching" ? current.ipa : `Gợi ý IPA: ${current.ipa}`}</p><button className="sound-button" onClick={playModel} aria-label="Nghe phát âm"><Volume2 size={20} /></button></div>}{skill === "listening" && <div className="audio-stage"><div className="waveform" aria-hidden="true">{[2,5,8,4,9,6,3,7,5,8,4,2].map((height, index) => <i style={{ height: `${height * 5}px` }} key={index} />)}</div><button className="listen-circle" onClick={playModel} aria-label="Nghe từ mẫu"><Play aria-hidden="true" size={24} fill="currentColor" /></button><p>Nhấn để nghe · tốc độ 0.88×</p>{attempts < 3 && <small>Gợi ý IPA: {current.ipa}</small>}</div>}{skill === "speaking" && <div className="speak-stage"><p className="target-word">{itemAnswer(current, skill)}</p><span>{current.ipa}</span><div><button className="btn-secondary" onClick={playModel}><Volume2 aria-hidden="true" size={17} /> Nghe mẫu</button>{mode === "spelling" && <button className={`btn-record ${isRecording ? "is-recording" : ""}`} onClick={startRecording}><Mic2 aria-hidden="true" size={17} /> {isRecording ? "Đang nghe..." : "Bắt đầu nói"}</button>}</div></div>}{skill === "reading" && <div className="reading-stage"><span>Read for meaning</span><blockquote>{isSentenceItem(current) ? current.sentence : `${current.word}: ${current.examples?.[0] || current.meaning}`}</blockquote><small>{isSentenceItem(current) ? current.structure || "Câu giao tiếp thực tế" : current.ipa}</small></div>}{skill === "writing" && <div className="writing-stage"><span>Viết từ tiếng Anh có nghĩa</span><blockquote>“{current.meaning}”</blockquote>{attempts < 3 && <small>Gợi ý IPA: {current.ipa}</small>}</div>}{mode === "matching" || mode === "quiz" ? <div className="option-grid">{modeOptions.map((option) => <button className={finalized && normalizeAnswer(option) === normalizeAnswer(mode === "matching" || skill === "speaking" || skill === "reading" ? current.meaning : itemAnswer(current, skill)) ? "is-correct" : ""} disabled={finalized} onClick={() => { setAnswer(option); evaluate(option); }} key={option}>{option}</button>)}</div> : <div className="answer-box"><label htmlFor="practice-answer">{skill === "speaking" ? "Transcript giọng nói" : "Câu trả lời của bạn"}</label><div><input id="practice-answer" className="input-field" value={answer} onChange={(event) => setAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") evaluate(); }} placeholder={skill === "speaking" ? "Nói bằng micro hoặc nhập tại đây..." : "Nhập câu trả lời..."} disabled={finalized} autoComplete="off" /><button className="btn-primary" onClick={() => evaluate()} disabled={finalized}>Kiểm tra</button></div></div>}</>}
              {mode !== "flashcards" && <div className="attempt-line"><span>Attempts</span><div>{[0,1,2].map((dot) => <i className={dot < attempts ? "is-live" : ""} key={dot} />)}</div></div>}
              {feedback && <div className={`feedback ${feedback.type}`}>{feedback.message}</div>}
              {finalized && <div className="answer-detail"><div><small>Ý nghĩa</small><p>{current.meaning}</p></div>{current.examples?.[0] && <div><small>Ví dụ thực tế</small><p>{current.examples[0]}</p></div>}<button className="btn-primary" onClick={nextQuestion}>{questionNumber === 10 ? "Hoàn thành phiên" : "Câu tiếp theo →"}</button></div>}
            </>}
          </article>
        </div>
      </section>
    </div>
  );
}
