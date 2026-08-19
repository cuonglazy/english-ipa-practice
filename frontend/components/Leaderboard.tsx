"use client";

import { useEffect, useMemo, useState } from "react";
import { getIdentity, getQuizAttempts, sampleQuiz, type QuizAttempt } from "@/lib/storage";
import { listSharedRooms } from "@/lib/firebaseQuizRooms";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function rankAttempts(attempts: QuizAttempt[], selectedQuiz = "") {
  const filtered = selectedQuiz ? attempts.filter((item) => item.quizId === selectedQuiz) : attempts;
  const bestByName = new Map<string, QuizAttempt>();
  filtered.forEach((attempt) => { const key = `${attempt.quizId}:${attempt.nickname.trim().toLocaleLowerCase("vi")}`; const current = bestByName.get(key); if (!current || attempt.score > current.score || (attempt.score === current.score && attempt.durationSeconds < current.durationSeconds)) bestByName.set(key, attempt); });
  return [...bestByName.values()].sort((a, b) => b.score - a.score || a.durationSeconds - b.durationSeconds || b.createdAt - a.createdAt);
}

export function Leaderboard() {
  const [quizId, setQuizId] = useState("");
  const [entries, setEntries] = useState<QuizAttempt[]>([]);
  const [quizzes, setQuizzes] = useState<{ id: string; title: string }[]>([]);
  const [identity, setIdentity] = useState("");
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void (async () => {
      const requestedQuiz = new URLSearchParams(window.location.search).get("quiz") || "";
      const localAttempts = getQuizAttempts();
      const sharedRooms = await listSharedRooms().catch(() => []);
      const remoteAttempts: QuizAttempt[] = sharedRooms.flatMap(({ room, quiz }) => room.participants.filter((item) => item.status === "finished").map((item) => ({ id: `${room.id}:${item.id}`, quizId: quiz.id, quizTitle: quiz.title, nickname: item.nickname, identityType: item.identityType, score: item.score, correct: item.correct, wrong: item.wrong, total: quiz.questions.length, durationSeconds: Math.max(1, Math.round(((item.finishedAt ?? Date.now()) - (room.startedAt ?? item.joinedAt)) / 1000)), createdAt: item.finishedAt ?? item.joinedAt, answers: [] })));
      const attempts = [...remoteAttempts, ...localAttempts];
      const uniqueQuizzes = new Map<string, string>([[sampleQuiz.id, sampleQuiz.title]]);
      attempts.forEach((attempt) => uniqueQuizzes.set(attempt.quizId, attempt.quizTitle));
      setQuizzes([...uniqueQuizzes].map(([id, title]) => ({ id, title })));
      setQuizId(requestedQuiz);
      setAllAttempts(attempts); setEntries(rankAttempts(attempts, requestedQuiz));
      setIdentity(getIdentity()?.nickname || "");
    })(); });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function changeQuiz(value: string) {
    setQuizId(value);
    setEntries(rankAttempts(allAttempts, value));
    window.history.replaceState(null, "", value ? `/leaderboard?quiz=${encodeURIComponent(value)}` : "/leaderboard");
  }

  const topThree = entries.slice(0, 3);
  const activeQuiz = quizzes.find((quiz) => quiz.id === quizId);
  const averageScore = useMemo(() => entries.length ? Math.round(entries.reduce((sum, item) => sum + item.score, 0) / entries.length) : 0, [entries]);

  return <div className="page-wrap leaderboard-page">
    <header className="page-heading"><div><p className="eyebrow">Community ranking</p><h1>Thi đua vui, nhìn thấy tiến bộ thật.</h1><p>Mỗi biệt danh chỉ giữ thành tích tốt nhất trong một bảng. Điểm ưu tiên độ chính xác, sau đó đến tốc độ.</p></div><a className="btn-primary" href="/quiz/play?id=sample-daily-english">Tham gia quiz mẫu</a></header>
    <section className="leaderboard-toolbar card-panel"><div><span className="live-dot" /><p><strong>{activeQuiz?.title || "Tất cả quiz"}</strong><small>{entries.length} người chơi có thành tích</small></p></div><label>Bộ quiz<select className="input-field" value={quizId} onChange={(event) => changeQuiz(event.target.value)}><option value="">Tất cả quiz</option>{quizzes.map((quiz) => <option value={quiz.id} key={quiz.id}>{quiz.title}</option>)}</select></label></section>
    {entries.length ? <><section className="podium" aria-label="Ba người dẫn đầu">{[1, 0, 2].map((index) => { const entry = topThree[index]; if (!entry) return null; return <article className={`podium-card rank-${index + 1} ${entry.nickname.toLocaleLowerCase("vi") === identity.toLocaleLowerCase("vi") ? "is-me" : ""}`} key={entry.id}><span className="podium-rank">{index + 1}</span><div className="podium-avatar">{entry.nickname.slice(0, 2).toLocaleUpperCase("vi")}</div><h2>{entry.nickname}</h2><strong>{entry.score}</strong><small>{entry.correct}/{entry.total} đúng · {formatDuration(entry.durationSeconds)}</small>{entry.identityType === "guest" && <i>Khách</i>}</article>; })}</section><section className="ranking-table card-panel"><header><span>Hạng</span><span>Người chơi</span><span>Kết quả</span><span>Thời gian</span><span>Điểm</span></header>{entries.map((entry, index) => <div className={entry.nickname.toLocaleLowerCase("vi") === identity.toLocaleLowerCase("vi") ? "is-me" : ""} key={entry.id}><strong>#{index + 1}</strong><p><span>{entry.nickname.slice(0, 2).toLocaleUpperCase("vi")}</span><b>{entry.nickname}{entry.nickname.toLocaleLowerCase("vi") === identity.toLocaleLowerCase("vi") && <small>Bạn</small>}</b></p><span>{entry.correct}/{entry.total} câu</span><span>{formatDuration(entry.durationSeconds)}</span><b>{entry.score}</b></div>)}</section><section className="rank-insights"><article className="metric-card"><span>Người chơi</span><strong>{entries.length}</strong><small>thành tích tốt nhất</small></article><article className="metric-card"><span>Điểm trung bình</span><strong>{averageScore}</strong><small>trên thang 1.000</small></article><article className="metric-card"><span>Kỷ lục</span><strong>{entries[0]?.score || 0}</strong><small>{entries[0]?.nickname}</small></article></section></> : <div className="empty-state card-panel"><span>♛</span><h2>Chưa có thành tích cho quiz này</h2><p>Hãy là người đầu tiên hoàn thành và xuất hiện trên bảng xếp hạng.</p><a className="btn-primary" href="/quiz/play?id=sample-daily-english">Làm quiz ngay</a></div>}
    <p className="data-note">Kết quả cá nhân được lưu trên thiết bị; bảng xếp hạng phòng được đồng bộ qua Firebase giữa điện thoại và laptop.</p>
  </div>;
}
