"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock3, LockKeyhole, Trophy, Users, Volume2, X } from "lucide-react";
import { normalizeAnswer } from "@/lib/catalog";
import { decodeQuiz, getIdentity, hashRoomPassword, saveQuizAttempt, saveQuizPracticeProgress, setGuestNickname, type QuizAttempt, type QuizDraft, type QuizParticipant, type QuizRoom } from "@/lib/storage";
import { createSharedRoom, getSharedRoomByCode, joinSharedRoom, leaveSharedRoom, subscribeSharedRoom, updateSharedParticipant } from "@/lib/firebaseQuizRooms";

function formatTime(seconds: number) { const minutes = Math.floor(seconds / 60); return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
function isCorrect(candidate: string, expected: string) { return normalizeAnswer(candidate) === normalizeAnswer(expected); }

export function QuizPlayer() {
  const router = useRouter();
  const [quiz, setQuiz] = useState<QuizDraft | null>(null);
  const [room, setRoom] = useState<QuizRoom | null>(null);
  const [participant, setParticipant] = useState<QuizParticipant | null>(null);
  const [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState("");
  const [accessGranted, setAccessGranted] = useState(false);
  const [nickname, setNickname] = useState("");
  const [identityType, setIdentityType] = useState<"guest" | "account">("guest");
  const [joined, setJoined] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [answer, setAnswer] = useState("");
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState<QuizAttempt | null>(null);
  const [joinError, setJoinError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const answersRef = useRef<string[]>([]);
  const finishingRef = useRef(false);

  useEffect(() => { answersRef.current = answers; }, [answers]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void (async () => {
      const params = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      try {
        const legacyQuiz = hash.get("quiz") ? decodeQuiz(hash.get("quiz")!) : null;
        const code = params.get("code") || (params.get("id") === "sample-daily-english" || (!params.get("id") && !legacyQuiz) ? "EV-DEMO" : legacyQuiz?.code);
        let shared = code ? await getSharedRoomByCode(code) : null;
        if (!shared && legacyQuiz) shared = await createSharedRoom(legacyQuiz, "active");
        if (!shared?.quiz.questions.length) { setLoadError("Phòng không tồn tại, đã đóng hoặc mã phòng không hợp lệ."); return; }
        setQuiz(shared.quiz); setRoom(shared.room); setAccessGranted(!shared.quiz.passwordHash); setSecondsRemaining(shared.quiz.timeLimit * 60); setAnswers(Array(shared.quiz.questions.length).fill(""));
        const identity = getIdentity(); if (identity) { setNickname(identity.nickname); setIdentityType(identity.type); }
      } catch (error) { setLoadError(error instanceof Error ? error.message : "Không kết nối được Firebase. Hãy kiểm tra mạng và Firestore Rules."); }
    })(); });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!room) return;
    return subscribeSharedRoom(room.code, (shared) => {
      if (!shared) { setLoadError("Phòng đã bị xóa."); return; }
      setRoom(shared.room); setQuiz(shared.quiz);
      const mine = participant ? shared.room.participants.find((item) => item.id === participant.id) : null; if (mine) setParticipant(mine);
      if (shared.room.status === "active" && shared.room.startedAt) { setStartedAt(shared.room.startedAt); setSecondsRemaining(Math.max(0, Math.ceil(((shared.room.endsAt ?? Date.now()) - Date.now()) / 1000))); }
      if (shared.room.status === "finished" && joined && !result && participant?.status !== "finished") finishQuiz(answersRef.current);
    }, () => setLoadError("Mất kết nối realtime với Firebase."));
    // Snapshot is keyed by room code; answersRef prevents grading a stale render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.code, participant?.id, joined, result]);

  useEffect(() => { if (!room || room.status !== "active" || result) return; const timer = window.setInterval(() => setSecondsRemaining(Math.max(0, Math.ceil(((room.endsAt ?? Date.now()) - Date.now()) / 1000))), 500); return () => window.clearInterval(timer); }, [room, result]);

  // The synchronized room clock is the trigger; finishQuiz reads the latest committed state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (joined && room?.status === "active" && !result && secondsRemaining === 0) finishQuiz(answersRef.current); }, [secondsRemaining, room?.status]);

  const current = quiz?.questions[currentIndex];
  const progress = quiz ? Math.round(((currentIndex + 1) / quiz.questions.length) * 100) : 0;
  const answeredCount = useMemo(() => answers.filter((item) => item.trim()).length, [answers]);

  async function unlockRoom() {
    if (!quiz?.passwordHash) { setAccessGranted(true); return; }
    const candidate = await hashRoomPassword(password);
    if (candidate !== quiz.passwordHash) { setJoinError("Mật khẩu phòng chưa đúng."); return; }
    setAccessGranted(true); setJoinError("");
  }

  async function enterLobby() {
    if (!quiz || !room) return;
    const cleanName = nickname.trim();
    if (cleanName.length < 2 || cleanName.length > 24) { setJoinError("Biệt danh cần từ 2 đến 24 ký tự."); return; }
    let joinedParticipant: QuizParticipant;
    try { joinedParticipant = await joinSharedRoom(room.code, cleanName, identityType); } catch (error) { setJoinError(error instanceof Error ? error.message : "Không vào được phòng Firebase."); return; }
    if (identityType === "guest") setGuestNickname(cleanName);
    setNickname(cleanName); setParticipant(joinedParticipant); setJoined(true); setJoinError("");
  }

  async function leaveLobby() {
    if (!room || !participant || leaving) return;
    setLeaving(true); setJoinError("");
    try {
      await leaveSharedRoom(room.code, participant.id);
      setJoined(false); setParticipant(null);
      router.replace("/quiz");
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Không thể rời phòng lúc này.");
      setLeaving(false);
    }
  }

  function playPrompt() { if (!current || !("speechSynthesis" in window)) return; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(current.prompt); utterance.lang = "en-US"; utterance.rate = 0.88; window.speechSynthesis.speak(utterance); }

  function reportLive(candidate: string, index = currentIndex) {
    if (!participant || !room || !quiz) return;
    const nextAnswers = [...answersRef.current]; nextAnswers[index] = candidate; answersRef.current = nextAnswers; setAnswers(nextAnswers);
    const answered = nextAnswers.filter((item) => item.trim());
    const correct = quiz.questions.filter((question, questionIndex) => nextAnswers[questionIndex]?.trim() && isCorrect(nextAnswers[questionIndex], question.answer)).length;
    void updateSharedParticipant(room.code, participant.id, { currentQuestion: index, currentAnswer: candidate, lastAnswerCorrect: candidate.trim() ? isCorrect(candidate, quiz.questions[index].answer) : undefined, correct, wrong: answered.length - correct, score: Math.round((correct / quiz.questions.length) * 800) }).catch(() => setJoinError("Mất kết nối khi gửi tiến độ."));
  }

  function commitAnswer() { const next = [...answersRef.current]; next[currentIndex] = answer.trim(); answersRef.current = next; setAnswers(next); reportLive(answer.trim()); return next; }
  function nextQuestion() { const next = commitAnswer(); if (!quiz || currentIndex >= quiz.questions.length - 1) { finishQuiz(next); return; } const nextIndex = currentIndex + 1; setCurrentIndex(nextIndex); setAnswer(next[nextIndex] || ""); if (participant && room) void updateSharedParticipant(room.code, participant.id, { currentQuestion: nextIndex, currentAnswer: next[nextIndex] || "", lastAnswerCorrect: undefined }); }
  function chooseQuestion(index: number) { const next = commitAnswer(); setCurrentIndex(index); setAnswer(next[index] || ""); if (participant && room) void updateSharedParticipant(room.code, participant.id, { currentQuestion: index, currentAnswer: next[index] || "", lastAnswerCorrect: next[index] ? isCorrect(next[index], quiz!.questions[index].answer) : undefined }); }
  function chooseOption(option: string) { setAnswer(option); reportLive(option); }

  function finishQuiz(finalAnswers = answersRef.current) {
    if (!quiz || result || finishingRef.current) return;
    finishingRef.current = true;
    const reviews = quiz.questions.map((question, index) => ({ questionId: question.id || `question-${index}`, prompt: question.prompt, answer: finalAnswers[index] || "", correctAnswer: question.answer, correct: isCorrect(finalAnswers[index] || "", question.answer), sourceItemId: question.sourceItemId, topic: question.topic }));
    const correct = reviews.filter((item) => item.correct).length;
    const wrong = quiz.questions.length - correct;
    const durationSeconds = Math.max(1, Math.round((Date.now() - (startedAt || Date.now())) / 1000));
    const accuracyScore = Math.round((correct / quiz.questions.length) * 800);
    const timeBudget = quiz.timeLimit * 60;
    const speedScore = correct ? Math.max(0, Math.round((1 - Math.min(durationSeconds, timeBudget) / timeBudget) * 200)) : 0;
    const attempt: QuizAttempt = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, quizId: quiz.id, quizTitle: quiz.title, nickname, identityType, score: accuracyScore + speedScore, correct, wrong, total: quiz.questions.length, durationSeconds, createdAt: Date.now(), answers: reviews };
    saveQuizAttempt(attempt);
    saveQuizPracticeProgress(quiz, attempt);
    if (participant && room) void updateSharedParticipant(room.code, participant.id, { status: "finished", currentQuestion: quiz.questions.length - 1, currentAnswer: finalAnswers.at(-1) || "", correct, wrong, score: attempt.score, total: quiz.questions.length, finishedAt: Date.now() });
    answersRef.current = finalAnswers; setAnswers(finalAnswers); setResult(attempt);
  }

  if (loadError) return <div className="page-wrap narrow-page"><section className="empty-state card-panel"><X size={32} /><h1>Không vào được phòng</h1><p>{loadError}</p><Link className="btn-primary" href="/quiz">Nhập mã khác</Link></section></div>;
  if (!quiz || !room) return <div className="page-wrap narrow-page"><div className="loading-state"><span /><p>Đang kiểm tra mã phòng...</p></div></div>;

  if (!accessGranted) return <div className="page-wrap quiz-join-page"><section className="quiz-access-card card-panel"><LockKeyhole size={38} /><span className="quiz-code">{quiz.code}</span><p className="eyebrow">Phòng có mật khẩu</p><h1>{quiz.title}</h1><p>Nhập đúng mật khẩu trước khi tạo biệt danh.</p><label>Mật khẩu<input className="input-field" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setJoinError(""); }} onKeyDown={(event) => { if (event.key === "Enter") unlockRoom(); }} autoFocus /></label>{joinError && <div className="feedback error">{joinError}</div>}<button className="btn-primary" onClick={unlockRoom}>Xác nhận mật khẩu</button><Link className="text-link" href="/quiz">Nhập mã phòng khác</Link></section></div>;

  if (!joined) return <div className="page-wrap quiz-join-page"><section className="quiz-join card-panel"><div className="join-visual"><span className="quiz-code">{quiz.code}</span><p className="eyebrow">{room.status === "lobby" ? "Waiting room" : "Live challenge"}</p><h1>{quiz.title}</h1><p>{quiz.className} · {quiz.questions.length} câu · {quiz.timeLimit} phút</p><div className="join-meta"><span><b>{quiz.questions.length}</b><small>Câu hỏi</small></span><span><b>{quiz.questionType === "multiple-choice" ? "A/B/C/D" : "Text"}</b><small>Hình thức</small></span><span><b>{room.participants.length}</b><small>Đã vào</small></span></div></div><div className="join-form"><p className="eyebrow">Mã phòng hợp lệ</p><h2>{identityType === "account" ? `Xin chào, ${nickname}` : "Chọn biệt danh của bạn"}</h2><p>Chủ phòng sẽ bấm bắt đầu để mọi người cùng chạy thời gian.</p><label>Biệt danh<input className="input-field" value={nickname} onChange={(event) => { setNickname(event.target.value); setJoinError(""); }} maxLength={24} disabled={identityType === "account"} placeholder="Ví dụ: Panda xanh" /></label>{joinError && <div className="feedback error">{joinError}</div>}<button className="btn-primary" onClick={enterLobby}>Vào phòng chờ →</button>{identityType === "guest" && <small>Không cần tài khoản EVOLVE. Thiết bị được nhận diện an toàn bằng phiên Firebase ẩn danh.</small>}</div></section></div>;

  if (!result && room.status === "lobby") return <div className="page-wrap narrow-page"><section className="waiting-room card-panel"><div className="waiting-orbit"><Users size={34} /></div><span className="quiz-code">{room.code}</span><p className="eyebrow">Bạn đã vào phòng</p><h1>Đang chờ chủ phòng bắt đầu...</h1><p><strong>{nickname}</strong> đã sẵn sàng cùng {room.participants.length} người chơi.</p><div className="waiting-people">{room.participants.map((item) => <span key={item.id}>{item.nickname.slice(0, 2).toLocaleUpperCase("vi")}<small>{item.nickname}</small></span>)}</div><small>Trang sẽ tự chuyển sang câu hỏi khi chủ phòng bấm Bắt đầu.</small>{joinError && <div className="feedback error">{joinError}</div>}<button type="button" className="btn-secondary" onClick={leaveLobby} disabled={leaving}>{leaving ? "Đang thoát..." : "Thoát phòng"}</button></section></div>;

  if (result) return <div className="page-wrap quiz-result-page"><section className="quiz-result card-panel"><div className="result-score"><span>{result.score}</span><small>điểm</small></div><p className="eyebrow">Quiz completed</p><h1>{result.correct === result.total ? "Xuất sắc — bạn đã trả lời đúng tất cả!" : "Bạn đã hoàn thành thử thách."}</h1><p>{nickname}: <strong>{result.correct} đúng</strong> · <strong>{result.wrong} sai</strong> · {formatTime(result.durationSeconds)}.</p><div className="finish-actions"><Link className="btn-primary" href={`/leaderboard?quiz=${encodeURIComponent(quiz.id)}`}><Trophy size={17} /> Xem xếp hạng</Link><Link className="btn-secondary" href="/quiz">Vào phòng khác</Link></div><div className="result-review">{result.answers.map((review, index) => <div className={review.correct ? "is-correct" : "is-wrong"} key={review.questionId}><span>{review.correct ? <Check size={18} /> : <X size={18} />}</span><p><strong>Câu {index + 1}: {review.prompt}</strong><small>Bạn trả lời: {review.answer || "(bỏ trống)"}</small><small>Đáp án đúng: {review.correctAnswer}</small></p></div>)}</div></section></div>;

  return <div className="page-wrap quiz-player-page"><header className="quiz-player-header"><div><span className="quiz-code">{quiz.code}</span><h1>{quiz.title}</h1></div><div className={`quiz-timer ${secondsRemaining < 60 ? "is-warning" : ""}`}><Clock3 size={18} /><small>Thời gian còn lại</small><strong>{formatTime(secondsRemaining)}</strong></div></header><div className="quiz-progress"><span style={{ width: `${progress}%` }} /></div><section className="quiz-player-layout"><aside className="question-map card-panel"><p className="eyebrow">Bộ câu hỏi</p><div>{quiz.questions.map((_, index) => <button className={`${index === currentIndex ? "is-active" : ""} ${answers[index]?.trim() ? "is-done" : ""}`} onClick={() => chooseQuestion(index)} key={index}>{index + 1}</button>)}</div><footer><span>{answeredCount}/{quiz.questions.length} đã trả lời</span><button onClick={() => finishQuiz(commitAnswer())}>Nộp bài</button></footer></aside><article className="quiz-question card-panel"><div className="question-label"><span>{String(currentIndex + 1).padStart(2, "0")}</span><p><small>{current?.topic || quiz.topic}</small><strong>{quiz.skill === "listening" ? "Nghe và chọn/nhập câu trả lời" : quiz.questionType === "multiple-choice" ? "Chọn đáp án đúng nhất" : "Nhập câu trả lời phù hợp nhất"}</strong></p></div>{quiz.skill === "listening" ? <div className="audio-stage compact-audio"><div className="waveform">{[3,7,4,9,5,8,3,6,9,4,7,2].map((height, index) => <i style={{ height: `${height * 4}px` }} key={index} />)}</div><button className="listen-circle" onClick={playPrompt}><Volume2 size={24} /></button><p>Nhấn để nghe lại câu hỏi</p></div> : <div className="quiz-prompt"><span>Question {currentIndex + 1}</span><blockquote>{current?.prompt}</blockquote>{current?.meaning && <small>{current.meaning}</small>}</div>}{current?.choices?.length ? <div className="quiz-choice-grid">{current.choices.map((option, index) => <button className={answer === option ? "is-selected" : ""} onClick={() => chooseOption(option)} key={option}><b>{String.fromCharCode(65 + index)}</b><span>{option}</span></button>)}</div> : <div className="answer-box"><label htmlFor="quiz-answer">Câu trả lời của bạn</label><div><input id="quiz-answer" className="input-field" value={answer} onChange={(event) => { setAnswer(event.target.value); reportLive(event.target.value); }} onKeyDown={(event) => { if (event.key === "Enter") nextQuestion(); }} placeholder="Nhập câu trả lời..." autoFocus /></div></div>}<button className="btn-primary quiz-next-button" onClick={nextQuestion}>{currentIndex === quiz.questions.length - 1 ? "Nộp bài" : "Câu tiếp theo →"}</button></article></section></div>;
}
