"use client";

import { useEffect, useState } from "react";
import { Compass, Flame, RotateCcw } from "lucide-react";
import { ActionLink, Badge, InlineState } from "./ui/Primitives";
import { DailyLessonPreview } from "./ui/DailyLessonPreview";
import { WeeklyActivity } from "./ui/WeeklyActivity";
import { buildActivityDays, type ActivityDay } from "./ui/activity";
import { buildCoachContext } from "@/lib/learning/coachContext";
import { buildLocalErrorSnapshot, localLearningProviders } from "@/lib/learning/providers";
import { calculateCurrentStreak, getContentProgress, getCurrentUser, getDailyLessonSession, getLearningHistory, getPracticeResults, getProfile, getSmartReviewItems } from "@/lib/storage";

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function Dashboard() {
  const [view, setView] = useState({ ready: false, name: "bạn", level: "A1", title: "Everyday English", objective: "Một bài ngắn được sắp xếp theo trình độ của bạn.", activityCount: 10, minutes: 7, reviewCount: 0, streak: 0, strongerThisWeek: 0, completed: false, current: 0, days: [] as ActivityDay[], coach: "Bắt đầu với một bài ngắn, có hướng dẫn từng bước." });
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { void (async () => {
      setError(false);
      try {
      const user = getCurrentUser();
      const profile = getProfile();
      const progress = getContentProgress();
      const review = getSmartReviewItems();
      const date = localDate();
      const results = getPracticeResults();
      const history = getLearningHistory().recent;
      const now = Date.now();
      const session = getDailyLessonSession(date);
      const plan = session?.planSnapshot ?? await localLearningProviders.lessonPlanner.build({ date, level: profile.currentLevel, goal: profile.learningGoal, userSeed: user?.id ?? "guest", progress, reviewIds: review.map((item) => item.contentId), results, history, now });
      if (!active) return;
      const activityCount = session?.activityOrder.length || plan.activities.length;
      const completed = Boolean(session?.completedAt);
      const current = session && !completed ? session.activityIndex : 0;
      const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
      const strongerThisWeek = new Set(results.filter((item) => item.correct && item.contentId && item.createdAt >= weekAgo).map((item) => item.contentId)).size;
      const errors = buildLocalErrorSnapshot(results, progress, now);
      const coachContext = buildCoachContext({ level: plan.level, learnerState: plan.lifecycle, plan, reviewDueCount: plan.reviewCount, errors, history, now });
      setView({ ready: true, name: user ? profile.displayName.split(" ").at(-1) || profile.displayName : "bạn", level: plan.level, title: plan.title, objective: plan.objective, activityCount, minutes: plan.estimatedMinutes, reviewCount: review.length, streak: calculateCurrentStreak(), strongerThisWeek, completed, current, days: buildActivityDays(results.map((item) => item.createdAt), history.map((item) => item.date), new Date(now)), coach: localLearningProviders.coach.message(completed ? "homeCompleted" : "home", coachContext) });
      } catch { if (active) setError(true); }
    })(); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [attempt]);

  return <main className="v3-page v3-home">
    <header className="v3-page-header"><div><p className="v3-eyebrow">Một chút tiếng Anh mỗi ngày</p><h1>Chào {view.name} <span className="v3-greeting-wave" aria-hidden="true">👋</span></h1><p>{view.coach}</p></div>{view.ready && <Badge><Flame size={16} aria-hidden="true" />{view.streak} ngày liên tiếp</Badge>}</header>
    <DailyLessonPreview lesson={view} ready={view.ready} error={error} onRetry={() => setAttempt((value) => value + 1)} />
    <div className="v3-home-secondary">
      <section className="v3-review-preview v3-panel" aria-labelledby="home-review-title"><span className="v3-icon-tile"><RotateCcw size={21} aria-hidden="true" /></span><div><p className="v3-eyebrow">Smart Review</p><h2 id="home-review-title">Giữ lại những gì đã học</h2><p>{!view.ready ? "Nội dung cần ôn sẽ xuất hiện ở đây." : view.reviewCount ? `${view.reviewCount} nội dung cần bạn dành thêm một chút thời gian.` : "Chưa có nội dung đến hạn. Tiếp tục theo nhịp của bạn."}</p><ActionLink href="/review" variant="quiet">{view.reviewCount ? "Bắt đầu ôn" : "Mở Review"}</ActionLink></div></section>
      <section className="v3-consistency" aria-labelledby="home-week-title"><h2 id="home-week-title">Đều đặn từng ngày</h2>{view.ready ? <><WeeklyActivity days={view.days} /><p>{view.strongerThisWeek > 0 ? `${view.strongerThisWeek} nội dung được củng cố trong 7 ngày qua.` : "Mỗi buổi học ngắn đều là một bước tiến."}</p></> : <InlineState title="7 ngày gần nhất">Hoạt động học sẽ được hiển thị sau khi tải xong.</InlineState>}</section>
    </div>
    <footer className="v3-explore-row"><Compass size={21} aria-hidden="true" /><div><strong>Bạn muốn tự chọn nội dung?</strong><p>Từ vựng, câu, ngữ pháp và các kỹ năng đều ở Learn.</p></div><ActionLink href="/learn" variant="quiet">Khám phá Learn</ActionLink></footer>
  </main>;
}
