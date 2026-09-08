"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Brain, ChevronLeft, ChevronRight, Grid2X2, Mic2, Play, SpellCheck, Volume2 } from "lucide-react";
import { isSentenceItem, loadCatalog, normalizeAnswer, shuffle, skillDefinitions, topicsForSkill, type LearningItem, type SkillId } from "@/lib/catalog";
import { addPracticeResult, getCurrentUser, getPracticeScope, getProfile, getSmartReviewItems, savePracticeScope } from "@/lib/storage";
import { SkillIcon } from "@/components/SkillIcon";
import { cefrLevels, type CefrLevel } from "@/lib/roadmap";
import { contentSkillForScope, itemBelongsToTarget, modalityForScope, type LearningTarget, type PracticeModality, type PracticeScope, type SkillPracticeTarget } from "@/lib/learning/contract";

type Feedback = { type: "success" | "error" | "hint"; message: string } | null;
type PracticeMode = PracticeModality;
interface SpeechRecognitionLike { lang: string; interimResults: boolean; maxAlternatives: number; start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; }
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
const ALL_TOPICS = "all-topics";

const practiceModes = [
  { id: "flashcards" as const, label: "Flashcards", description: "Lật thẻ và tự đánh giá", icon: BookOpen },
  { id: "matching" as const, label: "Matching", description: "Ghép từ với ý nghĩa", icon: Grid2X2 },
  { id: "spelling" as const, label: "Spelling", description: "Nghe/nhìn và viết lại", icon: SpellCheck },
  { id: "quiz" as const, label: "Quiz", description: "Chọn đáp án nhanh", icon: Brain },
  { id: "listening" as const, label: "Listening", description: "Nghe chính nội dung đã chọn", icon: Volume2 },
  { id: "speaking" as const, label: "Speaking", description: "Phát âm nội dung đã chọn", icon: Mic2 },
];

const topicCounts: Record<string, number> = { "daily-life": 300, dreams: 257, education: 217, family: 213, food: 228, health: 233, hobbies: 274, jobs: 100, nature: 100, technology: 163, travel: 157, daily: 207, "wh-question": 194, conditional: 220, wish: 200 };

function itemText(item: LearningItem) { return isSentenceItem(item) ? item.sentence : item.word; }
function expectedAnswer(item: LearningItem, modality: PracticeMode | SkillPracticeTarget) { return modality === "matching" || modality === "reading" ? item.meaning : itemText(item); }
function itemPrompt(item: LearningItem, modality: PracticeMode | SkillPracticeTarget) { return modality === "reading" ? itemText(item) : modality === "listening" ? "Nội dung bạn nghe được" : modality === "speaking" ? `Phát âm: ${itemText(item)}` : item.meaning; }
function createResultIdentity() { const createdAt = Date.now(); return { createdAt, id: `${createdAt}-${Math.random().toString(36).slice(2, 7)}` }; }

export function PracticeLab() {
  const [learningTarget, setLearningTarget] = useState<LearningTarget>("vocabulary");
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
  const [mode, setMode] = useState<PracticeMode>("flashcards");
  const [started, setStarted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [showMoreItems, setShowMoreItems] = useState(false);
  const [topicSelected, setTopicSelected] = useState(false);
  const [reviewType, setReviewType] = useState<"vocabulary" | "sentence" | null>(null);
  const topicCarouselRef = useRef<HTMLDivElement>(null);
  const topicDrag = useRef({ active: false, moved: false, startX: 0, scrollLeft: 0, pointerId: -1 });

  const scope: PracticeScope = { target: learningTarget, topic, skill: learningTarget === "skill" ? skill as SkillPracticeTarget : undefined };
  const contentSkill = contentSkillForScope(scope);
  const modality = modalityForScope(scope, mode);
  const availableTopics = topicsForSkill(contentSkill);
  const current = items[currentIndex];
  const definition = skillDefinitions.find((item) => item.id === (learningTarget === "skill" ? skill : learningTarget === "vocabulary" ? "vocabulary" : "reading"))!;
  const targetLabel = learningTarget === "vocabulary" ? "Vocabulary" : learningTarget === "sentence" ? "Sentence" : definition.label;
  const modeLabel = learningTarget === "skill" ? definition.label : practiceModes.find((item) => item.id === mode)?.label ?? mode;
  const choiceMode = modality === "matching" || modality === "quiz" || modality === "reading";
  const sessionSize = reviewType ? Math.min(10, items.length) : 10;
  const topicDefinition = topic === ALL_TOPICS
    ? { value: ALL_TOPICS, label: "Random · tất cả chủ đề", description: "Nội dung được trộn từ toàn bộ thư viện", image: "sprite-0" }
    : availableTopics.find((item) => item.value === topic) ?? availableTopics[0];

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setSignedIn(Boolean(getCurrentUser()));
      setLevel(getProfile().currentLevel);
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("skill") as SkillId | null;
      const requestedTarget = params.get("target") as LearningTarget | null;
      const requestedTopic = params.get("topic");
      const requestedReviewType = params.get("review") === "smart" ? params.get("type") : null;
      if (requestedReviewType === "vocabulary" || requestedReviewType === "sentence") {
        window.location.replace("/review/session");
        return;
      }
      const saved = getPracticeScope();
      const target = requestedTarget && ["vocabulary", "sentence", "skill"].includes(requestedTarget)
        ? requestedTarget
        : requested === "vocabulary" ? "vocabulary" : requested ? "skill" : saved?.target ?? "vocabulary";
      const selectedSkill = target === "skill" && requested && requested !== "vocabulary" ? requested as SkillPracticeTarget : saved?.skill ?? "listening";
      const nextScope: PracticeScope = { target, skill: target === "skill" ? selectedSkill : undefined, topic: ALL_TOPICS };
      const sourceSkill = contentSkillForScope(nextScope);
      const selectedTopic = requestedTopic && topicsForSkill(sourceSkill).some((item) => item.value === requestedTopic)
        ? requestedTopic
        : saved?.target === target && topicsForSkill(sourceSkill).some((item) => item.value === saved.topic) ? saved.topic : ALL_TOPICS;
      setLearningTarget(target); setSkill(target === "vocabulary" ? "vocabulary" : target === "sentence" ? "reading" : selectedSkill); setTopic(selectedTopic);
      savePracticeScope({ ...nextScope, topic: selectedTopic });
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
    const topicIds = topic === ALL_TOPICS ? topicsForSkill(contentSkill).map((item) => item.value) : [topic];
    Promise.all(topicIds.map((topicId) => loadCatalog(contentSkill, topicId, level)))
      .then((catalogs) => { if (!active) return; const reviewIds = reviewType ? new Set(getSmartReviewItems().map((item) => item.contentId)) : null; const catalog = shuffle(catalogs.flat().filter((item) => itemBelongsToTarget(item.id, learningTarget) && (!reviewIds || Boolean(item.id && reviewIds.has(item.id))))); setItems(catalog); setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(catalog); })
      .catch((error: Error) => { if (active) setLoadError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [contentSkill, learningTarget, topic, level, reviewType, resetQuestion]);

  const modeOptions = (() => {
    if (!current) return [] as string[];
    const answerFor = (item: LearningItem) => expectedAnswer(item, modality);
    const distractors = shuffle(items.filter((item) => item !== current)).slice(0, 3).map(answerFor);
    return shuffle([answerFor(current), ...distractors]);
  })();

  function playModel() {
    if (!current || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(isSentenceItem(current) ? current.sentence : current.word);
    utterance.lang = getProfile().dialect;
    utterance.rate = modality === "listening" ? 0.88 : 0.78;
    window.speechSynthesis.speak(utterance);
  }

  function saveResult(candidate: string, correct: boolean, points: number) {
    if (!current) return;
    const correctAnswer = expectedAnswer(current, modality);
    const resultSkill: SkillId = ["listening", "speaking", "reading", "writing"].includes(modality) ? modality as SkillId : learningTarget === "vocabulary" ? "vocabulary" : "reading";
    addPracticeResult({ ...createResultIdentity(), contentId: current.id, skill: resultSkill, topic, prompt: itemPrompt(current, modality), userAnswer: candidate, correctAnswer, correct, points });
  }

  function evaluate(candidate = answer) {
    if (!current || finalized || !candidate.trim()) { if (!candidate.trim()) setFeedback({ type: "hint", message: "Hãy nhập hoặc chọn câu trả lời trước." }); return; }
    const expected = expectedAnswer(current, modality);
    const correct = normalizeAnswer(candidate) === normalizeAnswer(expected);
    if (correct) {
      const points = attempts === 3 ? 100 : attempts === 2 ? 70 : 40;
      setFinalized(true); setSessionCorrect((value) => value + 1); setSessionPoints((value) => value + points); setFeedback({ type: "success", message: `Chính xác! +${points} XP` }); saveResult(candidate, true, points); return;
    }
    if (attempts > 1) { const left = attempts - 1; setAttempts(left); setFeedback({ type: "error", message: `Chưa đúng. Bạn còn ${left} lượt thử.` }); return; }
    setAttempts(0); setFinalized(true); setFeedback({ type: "error", message: `Đáp án đúng: ${expected}` }); saveResult(candidate, false, 0);
  }

  function nextQuestion() { if (questionNumber >= sessionSize) { setSessionDone(true); return; } setQuestionNumber((value) => value + 1); resetQuestion(items, currentIndex); }
  function restartSession() { setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(items, currentIndex); }
  function chooseContentTarget(target: Exclude<LearningTarget, "skill">) { setLoading(true); setLoadError(""); setReviewType(null); setLearningTarget(target); setSkill(target === "vocabulary" ? "vocabulary" : "reading"); setMode("flashcards"); setTopic(ALL_TOPICS); setTopicSelected(false); savePracticeScope({ target, topic: ALL_TOPICS }); }
  function chooseStandaloneSkill(nextSkill: SkillPracticeTarget) { setLoading(true); setLoadError(""); setReviewType(null); setLearningTarget("skill"); setSkill(nextSkill); setTopic(ALL_TOPICS); setTopicSelected(false); savePracticeScope({ target: "skill", skill: nextSkill, topic: ALL_TOPICS }); }
  function chooseTopic(nextTopic: string) { setLoading(true); setLoadError(""); setTopic(nextTopic); savePracticeScope({ ...scope, topic: nextTopic }); }
  function beginPractice() { savePracticeScope(scope); setStarted(true); setQuestionNumber(1); setSessionCorrect(0); setSessionPoints(0); setSessionDone(false); resetQuestion(items); }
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
    if (learningTarget !== "skill") setMode("flashcards");
    chooseTopic(nextTopic);
    setTopicSelected(true);
  }

  function returnToLibrary() { setReviewType(null); setTopicSelected(false); setTopic(ALL_TOPICS); savePracticeScope({ ...scope, topic: ALL_TOPICS }); setLoading(true); }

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
    <nav className="skill-pill-tabs" aria-label="Chọn mục tiêu học"><button className={learningTarget === "vocabulary" ? "is-active" : ""} onClick={() => chooseContentTarget("vocabulary")}><SkillIcon skill="vocabulary" size={15} /><span>Vocabulary</span></button><button className={learningTarget === "sentence" ? "is-active" : ""} onClick={() => chooseContentTarget("sentence")}><BookOpen size={15} /><span>Sentence</span></button>{skillDefinitions.filter((item) => item.id !== "vocabulary").map((item) => <button className={learningTarget === "skill" && skill === item.id ? "is-active" : ""} onClick={() => chooseStandaloneSkill(item.id as SkillPracticeTarget)} key={item.id} style={{ "--skill-color": item.color } as React.CSSProperties}><SkillIcon skill={item.id} size={15} /><span>{item.label}</span></button>)}<a href="/grammar"><span>⚡</span> Grammar</a></nav>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Explore topics</p><h2>Chủ đề cho {targetLabel}</h2></div><button className="catalog-view-all" onClick={() => setShowAllTopics((value) => !value)}>{showAllTopics ? "Thu gọn" : "Xem tất cả"}</button></div><div className="topic-carousel-shell">{!showAllTopics && <button className="topic-carousel-arrow is-previous" onClick={() => scrollTopics(-1)} aria-label="Xem chủ đề phía trước"><ChevronLeft size={20} /></button>}<div ref={topicCarouselRef} className={`topic-card-grid ${showAllTopics ? "is-expanded" : "is-carousel"}`} onPointerDown={showAllTopics ? undefined : startTopicDrag} onPointerMove={showAllTopics ? undefined : moveTopicDrag} onPointerUp={showAllTopics ? undefined : endTopicDrag} onPointerCancel={showAllTopics ? undefined : endTopicDrag}>{availableTopics.map((item) => <button className={`topic-cover has-image ${item.image}`} onClick={() => openTopic(item.value)} key={item.value}><span className="topic-cover-image" /><span className="topic-cover-content"><small>{topicCounts[item.value] ?? 100} mục · {level}</small><strong>{item.label}</strong><i>{item.description}</i><span><b style={{ width: `${Math.min(100, 35 + (topicCounts[item.value] ?? 100) / 5)}%` }} /></span></span></button>)}</div>{!showAllTopics && <button className="topic-carousel-arrow is-next" onClick={() => scrollTopics(1)} aria-label="Xem thêm chủ đề"><ChevronRight size={20} /></button>}</div></section>
    <section className="practice-catalog-section latest-learning-section"><div className="section-heading"><div><p className="eyebrow">Learning target</p><h2>{targetLabel} mới nhất</h2></div><p>{loading ? "Đang chuẩn bị..." : `${items.length} nội dung từ phạm vi hiện tại`}</p></div><div className="vocabulary-preview-list">{loading ? <div className="loading-state compact-loading"><span /><p>Đang chuẩn bị dữ liệu {level}...</p></div> : items.slice(0, showMoreItems ? 6 : 2).map((item) => <article key={`${itemText(item)}-${item.meaning}`}><span><SkillIcon skill={definition.id} size={16} /></span><p><strong>{itemText(item)}</strong><small>{item.ipa} · {item.meaning}</small></p><b>{item.level}</b></article>)}</div>{items.length > 2 && <button className="catalog-show-more" onClick={() => setShowMoreItems((value) => !value)}>{showMoreItems ? "Ẩn bớt" : "Hiển thị thêm"}</button>}</section>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Practice modes</p><h2>{learningTarget === "skill" ? `${targetLabel} là mục tiêu chính` : `Chọn cách luyện ${targetLabel}`}</h2></div><p>{learningTarget === "skill" ? "Vocabulary và Sentence có thể hỗ trợ kỹ năng này." : `Đổi chế độ không thay đổi phạm vi ${targetLabel}.`}</p></div>{learningTarget !== "skill" && <div className="practice-mode-grid">{practiceModes.map((item) => { const Icon = item.icon; return <button className={mode === item.id ? "is-active" : ""} onClick={() => setMode(item.id)} key={item.id}><span><Icon size={21} /></span><strong>{item.label}</strong><small>{item.description}</small></button>; })}</div>}<div className="practice-launch random-launch"><p><strong>{targetLabel} · Random tất cả chủ đề · {level}</strong><span>{learningTarget === "skill" ? `Luyện tập trung kỹ năng ${targetLabel}` : practiceModes.find((item) => item.id === mode)?.description}</span></p><button className="btn-primary" onClick={beginPractice} disabled={loading || !items.length}>Bắt đầu luyện <Play size={16} /></button></div></section>
  </div>;

  if (!started) { const selectedTopic = availableTopics.find((item) => item.value === topic) ?? availableTopics[0]; return <div className="page-wrap practice-browser">
    <button className="practice-back" onClick={returnToLibrary}><ArrowLeft size={15} /> Quay lại thư viện chủ đề</button>
    <section className={`topic-detail-hero has-image ${selectedTopic.image}`}><span className="topic-cover-image" /><div><p className="eyebrow">{level} learning collection</p><h1>{selectedTopic.label}</h1><p>{selectedTopic.description}. Học xuyên suốt bằng Từ vựng, Nghe, Nói, Đọc và Viết.</p></div><label className="level-compact">Trình độ<select className="input-field" value={level} onChange={(event) => { setLoading(true); setLevel(event.target.value as CefrLevel); }}>{cefrLevels.map((item) => <option value={item} key={item}>{item}</option>)}</select></label></section>
    <div className="active-scope-banner"><span>Learning target</span><strong>{targetLabel} · {selectedTopic.label} · {level}</strong><small>{items.length} items · chọn cách bạn muốn luyện nội dung này</small></div>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">{targetLabel} preview</p><h2>Nội dung trong {selectedTopic.label}</h2></div><p>{loading ? "Đang phân loại..." : `${items.length} mục phù hợp ${level}`}</p></div><div className="vocabulary-preview-list">{loading ? <div className="loading-state"><span /><p>Đang chuẩn bị dữ liệu {level}...</p></div> : items.slice(0, 4).map((item) => <article key={itemText(item)}><span>{definition.icon}</span><p><strong>{itemText(item)}</strong><small>{item.ipa} · {item.meaning}</small></p><b>{item.level}</b></article>)}</div></section>
    <section className="practice-catalog-section"><div className="section-heading"><div><p className="eyebrow">Practice modes</p><h2>{learningTarget === "skill" ? `Luyện ${targetLabel}` : `Chọn cách luyện ${targetLabel}`}</h2></div><p>Phạm vi {targetLabel} · {selectedTopic.label} sẽ được giữ nguyên.</p></div>{learningTarget !== "skill" && <div className="practice-mode-grid">{practiceModes.map((item) => { const Icon = item.icon; return <button className={mode === item.id ? "is-active" : ""} onClick={() => setMode(item.id)} key={item.id}><span><Icon size={21} /></span><strong>{item.label}</strong><small>{item.description}</small></button>; })}</div>}<div className="practice-launch"><p><strong>{targetLabel} · {selectedTopic.label} · {level}</strong><span>{learningTarget === "skill" ? `Standalone ${targetLabel}` : practiceModes.find((item) => item.id === mode)?.description}</span></p><button className="btn-primary" onClick={beginPractice} disabled={loading || !items.length}>Bắt đầu luyện <Play size={16} /></button></div></section>
  </div>; }

  if (sessionDone) return <div className="page-wrap narrow-page"><section className="session-finish card-panel"><span className="finish-mark">✓</span><p className="eyebrow">Hoàn thành phiên học</p><h1>{sessionCorrect === sessionSize ? "Một phiên học rất tốt!" : `Bạn đã hoàn thành ${sessionSize} câu.`}</h1><p>{signedIn ? "Kết quả đã được lưu vào Review và tiến độ của tài khoản." : "Bạn đã học xong ở chế độ khách nên kết quả phiên này không được lưu."}</p><div className="finish-stats"><span><strong>{sessionCorrect}/{sessionSize}</strong><small>câu đúng</small></span><span><strong>{sessionPoints}</strong><small>XP phiên này</small></span></div><div className="finish-actions"><button className="btn-primary" onClick={restartSession}>{reviewType ? "Ôn lại phiên này" : "Học thêm 10 câu"}</button><button className="btn-secondary" onClick={() => { setSessionDone(false); setStarted(false); setReviewType(null); }}>Đổi nội dung</button>{signedIn ? <a className="btn-secondary" href="/review">Về Review</a> : <a className="btn-secondary" href="/login?next=/practice">Đăng nhập để lưu</a>}</div></section></div>;

  if (reviewType && !loading && !items.length) return <div className="page-wrap narrow-page"><section className="session-finish card-panel"><span className="finish-mark">✓</span><p className="eyebrow">Smart Review</p><h1>Bạn đã ôn xong phần này.</h1><p>Hiện chưa có nội dung {reviewType === "vocabulary" ? "Vocabulary" : "Sentence"} nào cần xem lại.</p><div className="finish-actions"><a className="btn-primary" href="/review">Quay lại Review</a><a className="btn-secondary" href="/learn">Tiếp tục học</a></div></section></div>;

  return (
    <div className="page-wrap practice-page">
      <header className="page-heading compact-heading"><div><button className="practice-back" onClick={() => setStarted(false)}><ArrowLeft size={15} /> Đổi nội dung</button><p className="eyebrow">Practice Lab · {level}</p><h1>{targetLabel}: {topicDefinition.label}</h1><p>{reviewType ? `Phiên ôn ${sessionSize} nội dung` : "Mỗi phiên 10 hoạt động"} · {modeLabel}.</p></div>{!signedIn && <a className="status-pill" href="/login?next=/practice"><span className="live-dot" /> Chế độ khách · không lưu</a>}</header>
      <div className="active-scope-banner is-session">
        <span>Active scope</span>
        <strong>{targetLabel} · {topicDefinition.label} · {level}</strong>
        <small>{learningTarget === "skill" ? `${modeLabel} là mục tiêu chính; Vocabulary và Sentence chỉ hỗ trợ.` : `${modeLabel} chỉ thay đổi cách luyện; nội dung ${targetLabel} vẫn được giữ nguyên.`}</small>
      </div>
      <section className="practice-layout">
        <aside className="practice-settings card-panel"><p className="eyebrow">Thiết lập phiên</p><label>Chủ đề<select className="input-field" value={topic} onChange={(event) => chooseTopic(event.target.value)}><option value={ALL_TOPICS}>Random · tất cả chủ đề</option>{availableTopics.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label><div className="session-meta"><span><small>Mục tiêu</small><strong>{targetLabel}</strong></span><span><small>Cách luyện</small><strong>{modeLabel}</strong></span><span><small>Quy mô</small><strong>{sessionSize} mục</strong></span></div><div className="tip-box"><b>Phạm vi đang học</b><p>{targetLabel} · {topicDefinition.label}. Chỉ thay đổi khi bạn chủ động chọn nội dung khác.</p></div></aside>
        <div className="practice-workspace">
          <div className="question-progress"><span>Câu {questionNumber} / {sessionSize}</span><div><i style={{ width: `${(questionNumber / Math.max(sessionSize, 1)) * 100}%` }} /></div><b>{sessionPoints} XP</b></div>
          <article className="question-card card-panel">
            {loading && <div className="loading-state"><span /><p>Đang chuẩn bị nội dung...</p></div>}
            {loadError && <div className="empty-state"><h2>Chưa tải được bài học</h2><p>{loadError}</p></div>}
            {!loading && !loadError && current && <>
              <div className="question-label"><span style={{ background: definition.color }}><SkillIcon skill={contentSkill} size={20} /></span><p><small>{targetLabel} · {topicDefinition.label} · {current.level}</small><strong>{modality === "flashcards" ? "Làm quen và ghi nhớ" : modality === "matching" ? "Ghép với ý nghĩa phù hợp" : modality === "quiz" || modality === "reading" ? "Chọn đáp án đúng" : modality === "listening" ? "Nghe và viết lại" : modality === "speaking" ? "Nghe mẫu và nói theo" : "Viết đáp án chính xác"}</strong></p></div>
              {modality === "flashcards" ? (
                <div className="flashcard-stage">
                  <div className={`flashcard-shell ${revealed ? "is-flipped" : ""}`}>
                    <article className="flashcard-face flashcard-front"><span className={`flashcard-topic-art has-image ${topicDefinition.image}`}><i className="topic-cover-image" /></span><small>{current.level} · {topicDefinition.label}</small><h2>{itemText(current)}</h2><p>{current.ipa}</p><button className="sound-button" onClick={playModel} aria-label="Nghe phát âm"><Volume2 size={20} /></button></article>
                    <article className="flashcard-face flashcard-back"><small>Ý nghĩa & ngữ cảnh</small><h3>{current.meaning}</h3><p>{current.examples?.[0] || "Hãy tự đặt một câu với nội dung này."}</p><span><Brain size={17} /> Đọc to, liên tưởng ngữ cảnh và nhắc lại ví dụ.</span></article>
                  </div>
                  <div className="flashcard-actions">{revealed ? <><button className="btn-secondary" onClick={() => rateFlashcard(false)} disabled={finalized}>Chưa nhớ</button><button className="btn-primary" onClick={() => rateFlashcard(true)} disabled={finalized}>Đã nhớ · +60 XP</button></> : <button className="btn-primary" onClick={() => setRevealed(true)}>Lật thẻ để khám phá</button>}</div>
                </div>
              ) : <>
                {modality === "listening" && <div className="audio-stage"><div className="waveform" aria-hidden="true">{[2,5,8,4,9,6,3,7,5,8,4,2].map((height, index) => <i style={{ height: `${height * 5}px` }} key={index} />)}</div><button className="listen-circle" onClick={playModel} aria-label="Nghe nội dung mẫu"><Play aria-hidden="true" size={24} fill="currentColor" /></button><p>Nhấn để nghe · tốc độ 0.88×</p>{attempts < 3 && <small>Gợi ý IPA: {current.ipa}</small>}</div>}
                {modality === "speaking" && <div className="speak-stage"><p className="target-word">{itemText(current)}</p><span>{current.ipa}</span><div><button className="btn-secondary" onClick={playModel}><Volume2 aria-hidden="true" size={17} /> Nghe mẫu</button><button className={`btn-record ${isRecording ? "is-recording" : ""}`} onClick={startRecording}><Mic2 aria-hidden="true" size={17} /> {isRecording ? "Đang nghe..." : "Bắt đầu nói"}</button></div></div>}
                {modality === "reading" && <div className="reading-stage"><span>Read for meaning</span><blockquote>{isSentenceItem(current) ? current.sentence : `${current.word}: ${current.examples?.[0] || current.meaning}`}</blockquote><small>{isSentenceItem(current) ? current.structure || "Câu giao tiếp thực tế" : current.ipa}</small></div>}
                {modality === "writing" && <div className="writing-stage"><span>Viết nội dung tiếng Anh có nghĩa</span><blockquote>“{current.meaning}”</blockquote>{attempts < 3 && <small>Gợi ý IPA: {current.ipa}</small>}</div>}
                {(modality === "matching" || modality === "quiz" || modality === "spelling") && <div className="vocabulary-stage"><span>{modality === "matching" ? `${targetLabel}: nội dung đến ý nghĩa` : `${targetLabel}: ý nghĩa đến nội dung`}</span><h2>{modality === "matching" ? itemText(current) : current.meaning}</h2><p>{modality === "matching" ? current.ipa : `Gợi ý IPA: ${current.ipa}`}</p>{modality === "matching" && <button className="sound-button" onClick={playModel} aria-label="Nghe phát âm"><Volume2 size={20} /></button>}</div>}
                {choiceMode ? <div className="option-grid">{modeOptions.map((option) => <button className={finalized && normalizeAnswer(option) === normalizeAnswer(expectedAnswer(current, modality)) ? "is-correct" : ""} disabled={finalized} onClick={() => { setAnswer(option); evaluate(option); }} key={option}>{option}</button>)}</div> : <div className="answer-box"><label htmlFor="practice-answer">{modality === "speaking" ? "Transcript giọng nói" : "Câu trả lời của bạn"}</label><div><input id="practice-answer" className="input-field" value={answer} onChange={(event) => setAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") evaluate(); }} placeholder={modality === "speaking" ? "Nói bằng micro hoặc nhập tại đây..." : "Nhập câu trả lời..."} disabled={finalized} autoComplete="off" /><button className="btn-primary" onClick={() => evaluate()} disabled={finalized}>Kiểm tra</button></div></div>}
              </>}
              {modality !== "flashcards" && <div className="attempt-line"><span>Attempts</span><div>{[0,1,2].map((dot) => <i className={dot < attempts ? "is-live" : ""} key={dot} />)}</div></div>}
              {feedback && <div className={`feedback ${feedback.type}`}>{feedback.message}</div>}
              {finalized && <div className="answer-detail"><div><small>Ý nghĩa</small><p>{current.meaning}</p></div>{current.examples?.[0] && <div><small>Ví dụ thực tế</small><p>{current.examples[0]}</p></div>}<button className="btn-primary" onClick={nextQuestion}>{questionNumber === sessionSize ? "Hoàn thành phiên" : "Câu tiếp theo →"}</button></div>}
            </>}
          </article>
        </div>
      </section>
    </div>
  );
}
