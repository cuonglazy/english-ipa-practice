"use client";

import Link from "next/link";
import { LearningState, LearningTopbar, useActivityFocus } from "@/components/ui/LearningChrome";
import { SpeechButton } from "@/components/SpeechButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, HelpCircle, Lightbulb, RotateCcw, Sparkles } from "lucide-react";
import { answerMatches, createInitialLessonSession, queueLessonRecovery, resolveSessionActivities, type DailyLessonActivity, type DailyLessonPlan } from "@/lib/learning/dailyLesson";
import { coachCopy, coachUiVi } from "@/lib/learning/coachCopy";
import { buildCoachContext, type CoachContextModel } from "@/lib/learning/coachContext";
import { createLearningSessionHistory } from "@/lib/learning/learningHistory";
import { buildLocalErrorSnapshot, localLearningProviders } from "@/lib/learning/providers";
import { aiLearningProviders } from "@/lib/learning/providers";
import { getAiCapabilities } from "@/lib/learning/aiClient";
import type { AiCapabilitiesResponse } from "@/lib/learning/aiContracts";
import type { ErrorIntelligenceSnapshot } from "@/lib/learning/errorIntelligence";
import {
  addPracticeResult,
  calculateCurrentStreak,
  getContentProgress,
  getCurrentUser,
  getDailyLessonSession,
  getLearningHistory,
  getMostRecentStaleDailyLessonSession,
  getPracticeResults,
  getProfile,
  getSmartReviewItems,
  saveDailyLessonSession,
  saveLearningSessionHistory,
  type DailyLessonRecovery,
  type DailyLessonSession,
  type DailyLessonSummary,
} from "@/lib/storage";

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function buildLessonSummary(
  activities: DailyLessonActivity[],
  session: DailyLessonSession,
  completedAt: number,
): DailyLessonSummary {
  const completed = activities.filter((activity) => session.outcomes[activity.id]);
  const correct = completed.filter((activity) => session.outcomes[activity.id]?.correct);
  const recovered = correct.filter((activity) => session.outcomes[activity.id]?.recovered);
  const demonstrated = correct.filter((activity) => session.outcomes[activity.id]?.assessed !== false);
  return {
    correctActivities: correct.length,
    totalActivities: activities.length,
    durationSeconds: Math.max(1, Math.round((completedAt - session.startedAt) / 1000)),
    strengthenedContentIds: [...new Set(demonstrated.map((activity) => activity.contentId))],
    recoveredContentIds: [...new Set(recovered.map((activity) => activity.contentId))],
    topicLabels: [...new Set(activities.map((activity) => activity.topicLabel))].slice(0, 3),
  };
}

export function GuidedLesson() {
  const [plan, setPlan] = useState<DailyLessonPlan | null>(null);
  const [session, setSession] = useState<DailyLessonSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"idle" | "wrong" | "correct" | "revealed">("idle");
  const [coachText, setCoachText] = useState<string | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [coachContext, setCoachContext] = useState<CoachContextModel | null>(null);
  const [errorSnapshot, setErrorSnapshot] = useState<ErrorIntelligenceSnapshot | null>(null);
  const [staleOffer, setStaleOffer] = useState<DailyLessonSession | null>(null);
  const [lessonRequest, setLessonRequest] = useState<{ date?: string; ignoreStale?: boolean }>({});
  const [aiCapabilities, setAiCapabilities] = useState<AiCapabilitiesResponse["capabilities"]>({ explanation: false, coach: false, conversation: false, translation: false });
  const [aiHelp, setAiHelp] = useState<{ loading: boolean; text: string; example?: string; failed?: boolean }>({ loading: false, text: "" });
  const aiRequestInFlight = useRef(false);

  useEffect(() => {
    let active = true;
    void getAiCapabilities().then((result) => { if (active) setAiCapabilities(result.capabilities); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      void (async () => {
        try {
          const profile = getProfile();
          const user = getCurrentUser();
          const reviewItems = getSmartReviewItems();
          const progress = getContentProgress();
          const results = getPracticeResults();
          const history = getLearningHistory().recent;
          const now = Date.now();
          const today = localDate();
          const queryDate = new URLSearchParams(window.location.search).get("date") ?? undefined;
          const date = lessonRequest.date ?? queryDate ?? today;
          const saved = getDailyLessonSession(date);
          if (!saved && date === today && !lessonRequest.ignoreStale) {
            const stale = getMostRecentStaleDailyLessonSession(today);
            if (stale) {
              if (active) setStaleOffer(stale);
              return;
            }
          }
          setStaleOffer(null);
          const nextPlan = saved?.planSnapshot ?? await localLearningProviders.lessonPlanner.build({
            date,
            level: profile.currentLevel,
            goal: profile.learningGoal,
            userSeed: user?.id ?? "guest",
            progress,
            reviewIds: reviewItems.map((item) => item.contentId),
            results,
            history,
            now,
          });
          if (!active) return;
          let nextSession = saved?.lessonId === nextPlan.id
            ? {
                ...saved,
                schemaVersion: 2 as const,
                sessionId: saved.sessionId ?? `${saved.lessonId}:${saved.startedAt}`,
                planSnapshot: saved.planSnapshot ?? nextPlan,
                activityOrder: saved.activityOrder.length > 0
                  ? saved.activityOrder
                  : nextPlan.activities.map((activity) => activity.id),
              }
            : createInitialLessonSession(nextPlan);
          const resolvedActivities = resolveSessionActivities(nextPlan, nextSession);
          if (nextSession.completedAt) {
            const completedAt = nextSession.completedAt;
            const completedSummary = nextSession.summary ?? buildLessonSummary(resolvedActivities, nextSession, completedAt);
            nextSession = { ...nextSession, summary: completedSummary };
            saveLearningSessionHistory(createLearningSessionHistory(nextPlan, nextSession, completedSummary, completedAt, resolvedActivities));
          }
          saveDailyLessonSession(nextSession);
          setPlan(nextPlan);
          setSession(nextSession);
          const errors = buildLocalErrorSnapshot(results, progress, now);
          const nextCoachContext = buildCoachContext({ level: nextPlan.level, learnerState: nextPlan.lifecycle, plan: nextPlan, reviewDueCount: nextPlan.reviewCount, errors, history, now });
          setErrorSnapshot(errors);
          setCoachContext(nextCoachContext);
          const resumed = Boolean(saved && saved.activityIndex > 0 && !saved.completedAt);
          const initialActivity = resolvedActivities[nextSession.activityIndex];
          const initialOutcome = initialActivity ? nextSession.outcomes[initialActivity.id] : undefined;
          if (initialActivity && initialOutcome) {
            setAnswer(initialActivity.kind === "reading-choice" ? initialActivity.meaning : initialActivity.answer);
            setFeedback(initialOutcome.correct ? "correct" : initialOutcome.attempts >= 2 ? "revealed" : "wrong");
            setShowHint(!initialOutcome.correct && initialOutcome.attempts === 1);
            setShowWhy(!initialOutcome.correct && initialOutcome.attempts >= 2);
          }
          const itemError = initialActivity ? errors.byContent[initialActivity.contentId] : undefined;
          setCoachText(resumed && initialActivity?.isReview
            ? localLearningProviders.coach.message("reviewItem", nextCoachContext, { repeatedFailure: itemError?.recurring, recentlyRecovered: itemError?.recentlyRecovered })
            : resumed ? coachCopy(nextPlan.level, "resume") : localLearningProviders.coach.message("lessonStart", nextCoachContext));
        } catch {
          if (active) setLoadError("Chưa tải được nội dung. Tiến độ trước đó vẫn được giữ; bạn có thể quay lại và thử mở bài lần nữa.");
        }
      })();
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
    };
  }, [lessonRequest]);

  const lessonActivities = useMemo(
    () => plan && session ? resolveSessionActivities(plan, session) : [],
    [plan, session],
  );
  const current = session ? lessonActivities[Math.min(session.activityIndex, lessonActivities.length - 1)] ?? null : null;
  const activityFocus = useActivityFocus(session?.completedAt ? "lesson-complete" : current?.id);
  const currentOutcome = current && session ? session.outcomes[current.id] : undefined;

  function recordAttempt(activity: DailyLessonActivity, correct: boolean, userAnswer: string, attemptNumber: number, errorOverride?: "incorrect" | "unknown" | "failed-recovery") {
    if (!session) return;
    const recoverySourceId = activity.recoveryOf ? session.recoveries[activity.recoveryOf]?.sourceActivityId : undefined;
    const followedExplanation = Boolean(recoverySourceId && session.outcomes[recoverySourceId]?.revealed);
    const supportUsed = [showHint ? "hint" as const : null, showWhy || followedExplanation ? "explanation" as const : null, errorOverride === "unknown" ? "unknown" as const : null].filter((value): value is "hint" | "explanation" | "unknown" => Boolean(value));
    const recovered = correct && Boolean(activity.recoveryOf);
    addPracticeResult({
      id: `${session.sessionId ?? session.lessonId}:${activity.id}:attempt:${attemptNumber}`,
      contentId: activity.contentId,
      skill: activity.contentType === "vocabulary"
        ? "vocabulary"
        : activity.kind === "listening"
          ? "listening"
          : activity.kind === "reading-choice"
            ? "reading"
            : "writing",
      topic: activity.topicId,
      prompt: activity.kind === "reading-choice" ? activity.title : activity.meaning,
      userAnswer,
      correctAnswer: activity.kind === "reading-choice" ? activity.meaning : activity.answer,
      correct,
      points: correct ? 100 : 0,
      createdAt: Date.now(),
      lessonId: session.lessonId,
      lessonSessionId: session.sessionId ?? `${session.lessonId}:${session.startedAt}`,
      activityId: activity.id,
      attemptNumber,
      supportUsed,
      errorSignal: correct ? undefined : errorOverride ?? (activity.recoveryOf && attemptNumber >= 2 ? "failed-recovery" : "incorrect"),
      recoveryOf: activity.recoveryOf,
      recovered,
    });
  }

  function submit(value = answer) {
    if (!current || !session || !plan || current.kind === "learn-card" || feedback === "correct" || feedback === "revealed") return;
    const correct = current.kind === "reading-choice" ? value === current.meaning : answerMatches(value, current);
    const attempts = (currentOutcome?.attempts ?? 0) + 1;
    const recovered = correct && Boolean(current.recoveryOf);
    recordAttempt(current, correct, value, attempts);
    let nextSession: DailyLessonSession = {
      ...session,
      outcomes: {
        ...session.outcomes,
        [current.id]: {
          activityId: current.id,
          correct,
          attempts,
          recovered,
          assessed: true,
          revealed: !correct && attempts >= 2,
        },
      },
    };

    if (current.recoveryOf) {
      const recovery = nextSession.recoveries[current.recoveryOf];
      const updatedRecovery: DailyLessonRecovery = {
        ...recovery,
        status: correct ? "recovered" : attempts >= 2 ? "unresolved" : "pending",
      };
      nextSession = {
        ...nextSession,
        recoveries: {
          ...nextSession.recoveries,
          [current.recoveryOf]: updatedRecovery,
        },
      };
    } else if (!correct && attempts >= 2) {
      nextSession = queueLessonRecovery(plan, nextSession, current);
    }

    setSession(nextSession);
    saveDailyLessonSession(nextSession);

    if (correct) {
      setFeedback("correct");
      setCoachText(coachCopy(plan.level, recovered ? "recovered" : "correct"));
      return;
    }

    if (attempts === 1) {
      setFeedback("wrong");
      setShowHint(true);
      setCoachText(coachCopy(plan.level, "retry"));
      return;
    }

    setAnswer(current.kind === "reading-choice" ? current.meaning : current.answer);
    setFeedback("revealed");
    setShowHint(false);
    setShowWhy(true);
    setCoachText(coachCopy(plan.level, "unknown"));
  }

  function revealAnswer() {
    if (!current || !session || !plan || current.kind === "learn-card") return;
    const attempts = (currentOutcome?.attempts ?? 0) + 1;
    recordAttempt(current, false, answer || "Mình chưa biết", attempts, "unknown");
    let nextSession: DailyLessonSession = {
      ...session,
      outcomes: {
        ...session.outcomes,
        [current.id]: {
          activityId: current.id,
          correct: false,
          attempts,
          recovered: false,
          assessed: true,
          revealed: true,
        },
      },
    };
    if (current.recoveryOf) {
      const recovery = nextSession.recoveries[current.recoveryOf];
      const updatedRecovery: DailyLessonRecovery = {
        ...recovery,
        status: "unresolved",
      };
      nextSession = {
        ...nextSession,
        recoveries: {
          ...nextSession.recoveries,
          [current.recoveryOf]: updatedRecovery,
        },
      };
    } else {
      nextSession = queueLessonRecovery(plan, nextSession, current);
    }
    setSession(nextSession);
    saveDailyLessonSession(nextSession);
    setAnswer(current.kind === "reading-choice" ? current.meaning : current.answer);
    setFeedback("revealed");
    setShowHint(false);
    setShowWhy(true);
    setCoachText(coachCopy(plan.level, "unknown"));
  }


  async function requestAiExplanation(requestKind: "why" | "simpler" | "example" | "meaning") {
    if (!current || !plan || !aiCapabilities.explanation || aiRequestInFlight.current) return;
    aiRequestInFlight.current = true;
    const localExplanation = localLearningProviders.explanation.explain(current);
    setAiHelp({ loading: true, text: "" });
    try {
      const result = await aiLearningProviders.explanation.explain({
        operation: "explanation", level: plan.level, language: "vi", contentId: current.contentId,
        contentType: current.contentType, activityType: current.kind, prompt: current.promptText ?? current.title,
        expectedAnswer: current.answer, learnerAnswer: answer, meaningVi: current.meaning, localExplanation,
        requestKind, mistakeState: feedback === "correct" ? "correct" : feedback === "revealed" ? "revealed" : "first-wrong",
      });
      setAiHelp({ loading: false, text: result.explanation, example: result.example });
    } catch {
      setAiHelp({ loading: false, failed: true, text: `Mình chưa thể giải thích bằng AI lúc này. Gợi ý có sẵn: ${localExplanation}` });
    } finally {
      aiRequestInFlight.current = false;
    }
  }

  async function requestAiCoach() {
    if (!current || !plan || !aiCapabilities.coach || aiRequestInFlight.current) return;
    aiRequestInFlight.current = true;
    const signal = errorSnapshot?.byContent[current.contentId];
    setAiHelp({ loading: true, text: "" });
    try {
      const result = await aiLearningProviders.coach.assist({
        operation: "coach", level: plan.level, language: "vi", theme: plan.focus, currentStage: current.stage,
        currentContent: current.title, plannerReason: current.reasonSelected,
        repeatedFailure: Boolean(signal?.recurring), recentlyRecovered: Boolean(signal?.recentlyRecovered),
        learnerQuestion: "Giúp mình hiểu lỗi hiện tại bằng một gợi ý ngắn.",
      });
      setAiHelp({ loading: false, text: result.message });
    } catch {
      setAiHelp({ loading: false, failed: true, text: coachText ?? current.hint });
    } finally {
      aiRequestInFlight.current = false;
    }
  }

  function continueLesson() {
    if (!current || !session || !plan || aiRequestInFlight.current) return;
    const outcomes = current.kind === "learn-card" && !currentOutcome
      ? { ...session.outcomes, [current.id]: { activityId: current.id, correct: true, attempts: 1, recovered: false, assessed: false } }
      : session.outcomes;
    const isLast = session.activityIndex >= lessonActivities.length - 1;
    const completedAt = isLast ? Date.now() : undefined;
    const next: DailyLessonSession = {
      ...session,
      activityIndex: isLast ? session.activityIndex : session.activityIndex + 1,
      outcomes,
      completedAt: completedAt ?? session.completedAt,
    };
    if (completedAt && !session.completedAt) {
      const summary = buildLessonSummary(lessonActivities, next, completedAt);
      next.summary = summary;
      saveLearningSessionHistory(createLearningSessionHistory(plan, next, summary, completedAt, lessonActivities));
    }
    setSession(next);
    saveDailyLessonSession(next);
    setAnswer("");
    setFeedback("idle");
    setShowHint(false);
    setShowWhy(false);
    setShowMeaning(false);
    setAiHelp({ loading: false, text: "" });
    if (!isLast) {
      const upcoming = lessonActivities[session.activityIndex + 1];
      setCoachText(upcoming.stage !== current.stage
        ? coachCopy(plan.level, "stageTransition", { stage: upcoming.stage })
          : upcoming.isReview && coachContext
          ? localLearningProviders.coach.message("reviewItem", coachContext, { repeatedFailure: errorSnapshot?.byContent[upcoming.contentId]?.recurring, recentlyRecovered: errorSnapshot?.byContent[upcoming.contentId]?.recentlyRecovered })
          : null);
    }
  }

  if (loadError) return <LearningState kind="error" title="Chưa thể chuẩn bị bài học hôm nay" action={<Link className="btn-primary" href="/learn">Quay lại Learn</Link>}>{loadError}</LearningState>;
  if (staleOffer) {
    const completedActivities = Math.min(staleOffer.activityIndex, staleOffer.activityOrder.length);
    return <main className="page-wrap guided-lesson-page learning-v3"><section className="lesson-stale card-panel"><span className="coach-orb"><RotateCcw size={27} /></span><p className="eyebrow">Bài học đang dở</p><h1>Bạn muốn học tiếp bài trước không?</h1><p><strong>{staleOffer.planSnapshot?.title}</strong> · đã hoàn thành {completedActivities}/{staleOffer.activityOrder.length} hoạt động. Bài cũ được giữ riêng và sẽ không trộn với bài hôm nay.</p><div className="lesson-complete-actions"><button className="btn-primary" onClick={() => { window.history.replaceState(null, "", `/learn/daily?date=${staleOffer.date}`); setLessonRequest({ date: staleOffer.date, ignoreStale: true }); }}>Học tiếp bài cũ <ArrowRight size={17} /></button><button className="btn-secondary" onClick={() => { window.history.replaceState(null, "", "/learn/daily"); setLessonRequest({ date: localDate(), ignoreStale: true }); }}>Bắt đầu bài hôm nay</button></div></section></main>;
  }
  if (!plan || !session || !current) return <LearningState kind="loading" title="Đang chuẩn bị bài học của bạn">Một bài học ngắn, đúng với tiến độ hiện tại.</LearningState>;

  if (session.completedAt) {
    const summary = session.summary ?? buildLessonSummary(lessonActivities, session, session.completedAt);
    const durationMinutes = Math.max(1, Math.round(summary.durationSeconds / 60));
    const streak = calculateCurrentStreak();
    return <main className="page-wrap guided-lesson-page learning-v3"><section ref={activityFocus} tabIndex={-1} aria-label="Kết quả bài học" className="lesson-complete card-panel"><div className="coach-orb"><Check size={30} /></div><p className="eyebrow">Bài học hoàn tất</p><h1>Bạn đã cải thiện điều gì hôm nay?</h1><div className="lesson-result-score"><strong>{summary.correctActivities} / {summary.totalActivities}</strong><span>{durationMinutes} phút</span></div><div className="lesson-improvements"><p><Check size={17} /><span><strong>{summary.strengthenedContentIds.length} nội dung được củng cố</strong><small>Từ những câu bạn đã trả lời đúng trong bài.</small></span></p><p><Check size={17} /><span><strong>{summary.recoveredContentIds.length} lỗi đã được khắc phục</strong><small>{summary.recoveredContentIds.length > 0 ? "Bạn đã nhớ lại được sau lần gặp khó." : "Không có lỗi nào được khắc phục trong phiên này. Các mục cần luyện thêm sẽ xuất hiện trong Review."}</small></span></p><p><Check size={17} /><span><strong>{summary.topicLabels.join(" · ") || plan.focus}</strong><small>Chủ đề và cấu trúc câu bạn vừa luyện.</small></span></p></div>{streak > 0 && <p className="lesson-result-streak">🔥 {streak} ngày học liên tiếp</p>}<p className="lesson-result-coach"><Sparkles size={15} />{coachContext ? localLearningProviders.coach.message("completion", coachContext, { recoveredCount: summary.recoveredContentIds.length, strengthenedCount: summary.strengthenedContentIds.length }) : summary.recoveredContentIds.length > 0 ? `Hôm nay bạn đã sửa được ${summary.recoveredContentIds.length} lỗi từng làm bạn vướng.` : "Bài hôm nay đã được lưu."}</p><div className="lesson-complete-actions"><Link className="btn-primary" href="/">Tiếp tục</Link><Link className="btn-secondary" href="/review">Ôn phần còn yếu</Link></div><small>Ngày mai Coach sẽ chuẩn bị một bài mới.</small></section></main>;
  }

  const canContinue = current.kind === "learn-card" || feedback === "correct" || feedback === "revealed";
  const progress = Math.round(((session.activityIndex + (canContinue ? 1 : 0)) / lessonActivities.length) * 100);

  return <main className="page-wrap guided-lesson-page learning-v3">
    <LearningTopbar title={plan.title} href="/" index={session.activityIndex + 1} total={lessonActivities.length} progress={progress} />
    <div className="lesson-stage-map" aria-label="Lộ trình bài học: Làm quen, Vận dụng, Ghi nhớ"><span className={current.stage === "learn" ? "is-active" : ""} aria-current={current.stage === "learn" ? "step" : undefined}>Learn</span><i /><span className={current.stage === "use" ? "is-active" : ""} aria-current={current.stage === "use" ? "step" : undefined}>Use</span><i /><span className={current.stage === "remember" ? "is-active" : ""} aria-current={current.stage === "remember" ? "step" : undefined}>Remember</span></div>
    {coachText && <p className="lesson-coach-line" aria-live="polite"><Sparkles size={15} /><span><strong>{coachUiVi.coachName}</strong>{coachText}</span></p>}

    <section ref={activityFocus} tabIndex={-1} aria-labelledby="lesson-instruction" data-feedback={feedback} className={`lesson-activity card-panel ${feedback !== "idle" ? `is-${feedback}` : ""}`}>
      <header><div><p className="eyebrow">{coachUiVi.stages[current.stage]} · {current.topicLabel}</p><h1 id="lesson-instruction">{coachUiVi.activityInstruction(current)}</h1></div><span>{current.isReview ? "Ôn lại" : current.level ?? plan.level}</span></header>

      {current.kind === "learn-card" ? <div className="lesson-learn-card"><small>{current.contentType === "vocabulary" ? "Từ mới" : "Câu hữu ích"}</small><h2 lang="en">{current.title}</h2><p className="lesson-ipa">{current.ipa}</p><p className="lesson-meaning">{current.meaning}</p>{current.example && <blockquote>{current.example}</blockquote>}<SpeechButton className="lesson-hear" text={current.title} language="en-US" label={coachUiVi.actions.hear} /></div> : <div className="lesson-question">
        {current.kind === "listening" ? <SpeechButton className="lesson-listen-button" text={current.title} language="en-US" label={coachUiVi.actions.hear} /> : <div className="lesson-cue"><small>{current.kind === "reading-choice" ? "Đọc" : current.kind === "guided-completion" ? "Hoàn thành mẫu" : "Gợi ý tiếng Việt"}</small><strong>{current.kind === "reading-choice" ? current.title : current.kind === "guided-completion" ? current.promptText : current.meaning}</strong>{(current.kind === "reading-choice" || current.kind === "guided-completion") && current.ipa && <span>{current.ipa}</span>}</div>}
        {current.kind === "reading-choice" ? <div className="lesson-choice-grid" role="group" aria-label="Chọn câu trả lời">{current.choices?.map((choice) => <button className={answer === choice ? "is-selected" : ""} aria-pressed={answer === choice} disabled={feedback === "correct" || feedback === "revealed"} key={choice} onClick={() => setAnswer(choice)}>{choice}</button>)}</div> : <input aria-label="Câu trả lời của bạn" aria-describedby="lesson-instruction" className="input-field lesson-answer" value={answer} disabled={feedback === "correct" || feedback === "revealed"} onChange={(event) => setAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) submit(); }} placeholder="Nhập câu trả lời…" autoComplete="off" />}
      </div>}

      {(showHint || showWhy || showMeaning || feedback !== "idle") && <aside className="lesson-support" role="status" aria-live="polite">
        {showMeaning && <p><BookOpen size={17} /><span><strong>{coachUiVi.actions.meaning}</strong>{current.meaning}</span></p>}
        {showHint && <p><Lightbulb size={17} /><span><strong>{coachUiVi.actions.hint}</strong>{current.hint}</span></p>}
        {showWhy && feedback !== "revealed" && <p><HelpCircle size={17} /><span><strong>Cách ghi nhớ</strong>{localLearningProviders.explanation.explain(current)}</span></p>}
        {feedback === "correct" && <p className="support-success"><Check size={17} /><span><strong>{currentOutcome?.recovered ? "Đã sửa được lỗi" : "Làm tốt lắm"}</strong>{current.meaning}</span></p>}
        {feedback === "revealed" && <><p><HelpCircle size={17} /><span><strong>Cùng ghi nhớ câu này</strong>{current.kind === "reading-choice" ? current.meaning : current.answer}</span></p><p><span><strong>Giải thích ngắn</strong>{localLearningProviders.explanation.explain(current)}</span></p>{current.example && <p><span><strong>Ví dụ</strong>{current.example}</span></p>}</>}
        {aiHelp.loading && <p className="ai-help-status" aria-live="polite"><Sparkles size={17} /><span>Đang giải thích…</span></p>}
        {aiHelp.text && <p className={aiHelp.failed ? "ai-help-status is-fallback" : "ai-help-status"}><Sparkles size={17} /><span><strong>{aiHelp.failed ? "Gợi ý có sẵn" : "EVOLVE Coach"}</strong>{aiHelp.text}{aiHelp.example && <small>Ví dụ: {aiHelp.example}</small>}</span></p>}
      </aside>}

      <footer className="learning-actions">{canContinue ? <button className="btn-primary" disabled={aiHelp.loading} onClick={continueLesson}>{coachUiVi.actions.continue} <ArrowRight size={17} /></button> : feedback === "wrong" ? <button className="btn-primary" onClick={() => { setAnswer(""); setFeedback("idle"); setCoachText(coachCopy(plan.level, "retry")); }}>{coachUiVi.actions.retry} <RotateCcw size={16} /></button> : <button className="btn-primary" disabled={!answer.trim()} onClick={() => submit()}>{coachUiVi.actions.check} <ArrowRight size={17} /></button>}<div className="lesson-help-actions">{current.kind !== "learn-card" && feedback !== "correct" && feedback !== "revealed" && <><SpeechButton text={current.title} language="en-US" label={coachUiVi.actions.hear} /><button aria-pressed={showMeaning} onClick={() => setShowMeaning((value) => !value)}><BookOpen size={16} /> {coachUiVi.actions.meaning}</button><button onClick={() => { setShowHint(true); setCoachText(coachCopy(plan.level, "hint")); }}><Lightbulb size={16} /> {coachUiVi.actions.hint}</button><button aria-pressed={showWhy} onClick={() => setShowWhy((value) => !value)}><HelpCircle size={16} /> {coachUiVi.actions.why}</button><button onClick={revealAnswer}>{coachUiVi.actions.unknown}</button></>}{current.kind !== "learn-card" && (showWhy || feedback === "revealed") && aiCapabilities.explanation && <><button disabled={aiHelp.loading} onClick={() => void requestAiExplanation("simpler")}><Sparkles size={16} /> Giải thích dễ hơn</button><button disabled={aiHelp.loading} onClick={() => void requestAiExplanation("example")}>Ví dụ khác</button></>}{current.kind !== "learn-card" && feedback !== "idle" && aiCapabilities.coach && <button disabled={aiHelp.loading} onClick={() => void requestAiCoach()}><Sparkles size={16} /> Hỏi Coach</button>}</div></footer>
    </section>
  </main>;
}
