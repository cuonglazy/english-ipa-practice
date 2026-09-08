"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Ear, HelpCircle, Lightbulb, Volume2 } from "lucide-react";
import { buildReviewActivities, queueReviewRecovery, reviewAnswerMatches, type ReviewActivity, type ReviewSessionState } from "@/lib/learning/reviewSession";
import { resolveLearningContents } from "@/lib/data/catalogRepository";
import { addPracticeResult, clearReviewSession, getCurrentUser, getProfile, getReviewSession, getSmartReviewItems, saveLearningSessionHistory, saveReviewSession, type LearningSessionHistory } from "@/lib/storage";

function createSession(activities: ReviewActivity[]): ReviewSessionState {
  const startedAt = Date.now();
  return { schemaVersion: 1, id: `smart-review:${startedAt}`, startedAt, activityIndex: 0, activities, outcomes: {}, requeuedContentIds: [] };
}

function play(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = getProfile().dialect; utterance.rate = .84; window.speechSynthesis.speak(utterance);
}

export function ReviewSession() {
  const [session, setSession] = useState<ReviewSessionState | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"idle" | "wrong" | "correct" | "revealed">("idle");
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { void (async () => {
      try {
        const saved = getReviewSession();
        if (saved?.activities?.length) { if (active) { setSession(saved); setReady(true); } return; }
        const selected = getSmartReviewItems().slice(0, 10);
        const entries = await resolveLearningContents(selected.map((item) => item.contentId));
        const next = createSession(buildReviewActivities(entries, selected.map((item) => item.contentId).join("|")));
        saveReviewSession(next); if (active) { setSession(next); setReady(true); }
      } catch { if (active) { setLoadError("Chưa thể chuẩn bị phiên ôn lúc này."); setReady(true); } }
    })(); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  const current = session?.activities[session.activityIndex];
  const outcome = current && session?.outcomes[current.id];
  const uniqueContentIds = useMemo(() => [...new Set(session?.activities.map((item) => item.contentId) ?? [])], [session]);

  function record(activity: ReviewActivity, candidate: string, correct: boolean, attempt: number, unknown = false) {
    if (!session) return;
    addPracticeResult({ id: `${session.id}:${activity.id}:attempt:${attempt}`, contentId: activity.contentId, skill: activity.contentType === "vocabulary" ? "vocabulary" : activity.kind === "listening" ? "listening" : "reading", topic: activity.topicId, prompt: activity.prompt, userAnswer: candidate, correctAnswer: activity.answer, correct, points: correct ? 80 : 0, createdAt: Date.now(), lessonId: "smart-review", lessonSessionId: session.id, activityId: activity.id, attemptNumber: attempt, supportUsed: unknown ? ["unknown"] : attempt > 1 ? ["hint"] : [], errorSignal: correct ? undefined : unknown ? "unknown" : activity.recoveryOf && attempt >= 2 ? "failed-recovery" : "incorrect", recoveryOf: activity.recoveryOf, recovered: correct && Boolean(activity.recoveryOf) });
  }

  function submit(candidate = answer, unknown = false) {
    if (!session || !current || feedback === "correct" || feedback === "revealed") return;
    const attempt = (outcome?.attempts ?? 0) + 1;
    const correct = !unknown && reviewAnswerMatches(candidate, current);
    record(current, candidate || "Mình chưa biết", correct, attempt, unknown);
    let next: ReviewSessionState = { ...session, outcomes: { ...session.outcomes, [current.id]: { attempts: attempt, correct, revealed: unknown || (!correct && attempt >= 2), recovered: correct && Boolean(current.recoveryOf) } } };
    if (!correct && (unknown || attempt >= 2)) next = queueReviewRecovery(next, current);
    setSession(next); saveReviewSession(next);
    if (correct) setFeedback("correct"); else if (!unknown && attempt === 1) setFeedback("wrong"); else { setFeedback("revealed"); setAnswer(current.answer); }
  }

  function complete(next: ReviewSessionState, completedAt: number) {
    const ids = [...new Set(next.activities.map((item) => item.contentId))];
    const mistakes = [...new Set(next.activities.filter((item) => (next.outcomes[item.id]?.attempts ?? 0) > 1 || next.outcomes[item.id]?.revealed).map((item) => item.contentId))];
    const recovered = [...new Set(next.activities.filter((item) => next.outcomes[item.id]?.recovered).map((item) => item.contentId))];
    const lastOutcome = (contentId: string) => [...next.activities].reverse().find((item) => item.contentId === contentId && next.outcomes[item.id]) ? next.outcomes[[...next.activities].reverse().find((item) => item.contentId === contentId && next.outcomes[item.id])!.id] : undefined;
    const weak = ids.filter((id) => !lastOutcome(id)?.correct);
    const record: LearningSessionHistory = { schemaVersion: 1, id: next.id, sessionId: next.id, lessonId: "smart-review", date: new Date(completedAt).toISOString().slice(0, 10), completedAt, durationSeconds: Math.max(1, Math.round((completedAt - next.startedAt) / 1000)), theme: "Smart Review", topicIds: [...new Set(next.activities.map((item) => item.topicId))], learnerState: "review", activityCount: next.activities.length, uniqueContentCount: ids.length, contentIds: ids, newContentIds: [], reviewContentIds: ids, weakContentIds: weak, mistakeContentIds: mistakes, recoveredContentIds: recovered, failedRecoveryContentIds: weak.filter((id) => next.requeuedContentIds.includes(id)), strengthenedContentIds: ids.filter((id) => lastOutcome(id)?.correct), activityKinds: [...new Set(next.activities.map((item) => item.kind))], correctActivities: next.activities.filter((item) => next.outcomes[item.id]?.correct).length };
    saveLearningSessionHistory(record);
  }

  function nextActivity() {
    if (!session) return;
    const last = session.activityIndex >= session.activities.length - 1;
    const completedAt = last ? Date.now() : undefined;
    const next = { ...session, activityIndex: last ? session.activityIndex : session.activityIndex + 1, completedAt: completedAt ?? session.completedAt };
    if (completedAt && !session.completedAt) complete(next, completedAt);
    setSession(next); saveReviewSession(next); setAnswer(""); setFeedback("idle");
  }

  if (!ready) return <main className="page-wrap review-session-page"><div className="loading-state"><span /><p>Đang chuẩn bị nội dung cần ôn…</p></div></main>;
  if (loadError) return <main className="page-wrap narrow-page"><section className="session-finish card-panel"><h1>{loadError}</h1><Link className="btn-primary" href="/review">Quay lại Review</Link></section></main>;
  if (!getCurrentUser()) return <main className="page-wrap narrow-page"><section className="session-finish card-panel"><h1>Đăng nhập để bắt đầu Smart Review.</h1><Link className="btn-primary" href="/login?next=/review/session">Đăng nhập</Link></section></main>;
  if (!session?.activities.length) return <main className="page-wrap narrow-page"><section className="session-finish card-panel"><span className="finish-mark"><Check /></span><h1>Bạn đã ôn xong lúc này.</h1><Link className="btn-primary" href="/learn">Tiếp tục học</Link></section></main>;
  if (session.completedAt) {
    const remembered = uniqueContentIds.filter((id) => [...session.activities].reverse().find((item) => item.contentId === id && session.outcomes[item.id]) && session.outcomes[[...session.activities].reverse().find((item) => item.contentId === id && session.outcomes[item.id])!.id]?.correct).length;
    const recovered = new Set(session.activities.filter((item) => session.outcomes[item.id]?.recovered).map((item) => item.contentId)).size;
    return <main className="page-wrap narrow-page"><section className="session-finish review-complete card-panel"><span className="finish-mark"><Check /></span><p className="eyebrow">Ôn tập hoàn tất ✨</p><h1>{uniqueContentIds.length} nội dung đã ôn</h1><div className="finish-stats"><span><strong>{remembered}</strong><small>nội dung đã nhớ lại</small></span><span><strong>{uniqueContentIds.length - remembered}</strong><small>cần luyện thêm</small></span><span><strong>~{Math.max(1, Math.round((session.completedAt - session.startedAt) / 60000))}</strong><small>phút</small></span></div>{recovered > 0 && <p>Bạn đã khắc phục được {recovered} lỗi trong phiên này.</p>}<Link className="btn-primary" href="/review" onClick={() => clearReviewSession()}>Xong</Link></section></main>;
  }
  if (!current) return null;
  const canContinue = feedback === "correct" || feedback === "revealed";
  return <main className="page-wrap review-session-page"><header className="lesson-topbar"><Link href="/review" aria-label="Rời phiên ôn"><ArrowLeft size={19} /></Link><div><span style={{ width: `${((session.activityIndex + (canContinue ? 1 : 0)) / session.activities.length) * 100}%` }} /></div><small>{session.activityIndex + 1}/{session.activities.length}</small></header><section className={`review-activity card-panel is-${feedback}`}><header><div><p className="eyebrow">Smart Review · {current.topicLabel}</p><h1>{current.kind === "recognition" ? "Chọn nghĩa phù hợp." : current.kind === "listening" ? "Nghe rồi viết lại." : current.kind === "completion" ? "Điền phần còn thiếu." : "Nhớ lại nội dung tiếng Anh."}</h1></div><span>{current.level}</span></header>{current.kind === "listening" ? <button className="lesson-listen-button" onClick={() => play(current.answer)}><Ear size={28} /><span>Nghe</span></button> : <div className="lesson-cue"><strong>{current.prompt}</strong>{current.ipa && <span>{current.ipa}</span>}</div>}{current.choices ? <div className="lesson-choice-grid">{current.choices.map((choice) => <button className={answer === choice ? "is-selected" : ""} disabled={canContinue} onClick={() => setAnswer(choice)} key={choice}>{choice}</button>)}</div> : <input className="input-field lesson-answer" value={answer} disabled={canContinue} onChange={(event) => setAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submit(); }} placeholder="Nhập câu trả lời…" autoComplete="off" />}{feedback === "wrong" && <aside className="lesson-support"><p><Lightbulb size={17} /><span><strong>Gợi ý</strong>{current.hint}</span></p></aside>}{feedback === "revealed" && <aside className="lesson-support"><p><HelpCircle size={17} /><span><strong>Đáp án đúng</strong>{current.answer}</span></p><p><span><strong>Giải thích ngắn</strong>{current.explanation}</span></p></aside>}{feedback === "correct" && <p className="review-feedback success"><Check size={17} /> Đúng rồi. Bạn đang nhớ chắc hơn.</p>}<footer><div className="lesson-help-actions">{!canContinue && <button onClick={() => submit("", true)}>Mình chưa biết</button>}{current.answer && <button onClick={() => play(current.answer)}><Volume2 size={16} /> Nghe</button>}</div>{canContinue ? <button className="btn-primary" onClick={nextActivity}>{session.activityIndex === session.activities.length - 1 ? "Xem kết quả" : "Tiếp tục"}</button> : <button className="btn-primary" onClick={() => submit()} disabled={!answer.trim()}>{feedback === "wrong" ? "Thử lại" : "Kiểm tra"}</button>}</footer></section></main>;
}
