"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, Compass, Flame, RotateCcw, Sparkles } from "lucide-react";
import { buildCoachContext } from "@/lib/learning/coachContext";
import { buildLocalErrorSnapshot, localLearningProviders } from "@/lib/learning/providers";
import { calculateCurrentStreak, getContentProgress, getCurrentUser, getDailyLessonSession, getLearningHistory, getPracticeResults, getProfile, getSmartReviewItems } from "@/lib/storage";

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function Dashboard() {
  const [view, setView] = useState({ ready: false, name: "bạn", level: "A1", title: "Everyday English", objective: "Một bài ngắn được sắp xếp theo trình độ của bạn.", activityCount: 10, minutes: 7, reviewCount: 0, streak: 0, strongerThisWeek: 0, completed: false, progress: 0, coach: "Bắt đầu với một bài ngắn, có hướng dẫn từng bước." });

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { void (async () => {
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
      const progressValue = session && !completed && session.activityIndex > 0 ? Math.round((session.activityIndex / Math.max(activityCount, 1)) * 100) : 0;
      const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
      const strongerThisWeek = new Set(results.filter((item) => item.correct && item.contentId && item.createdAt >= weekAgo).map((item) => item.contentId)).size;
      const errors = buildLocalErrorSnapshot(results, progress, now);
      const coachContext = buildCoachContext({ level: plan.level, learnerState: plan.lifecycle, plan, reviewDueCount: plan.reviewCount, errors, history, now });
      setView({ ready: true, name: user ? profile.displayName.split(" ").at(-1) || profile.displayName : "bạn", level: plan.level, title: plan.title, objective: plan.objective, activityCount, minutes: plan.estimatedMinutes, reviewCount: review.length, streak: calculateCurrentStreak(), strongerThisWeek, completed, progress: progressValue, coach: localLearningProviders.coach.message(completed ? "homeCompleted" : "home", coachContext) });
    })(); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  return <main className="page-wrap coach-home">
    <header className="coach-home-header"><div><p className="eyebrow">Home</p><h1>Chào {view.name} 👋</h1><p>{view.coach}</p></div><span className="home-streak"><Flame size={18} /> <strong>{view.streak}</strong> ngày</span></header>
    <section className={`today-lesson-card ${view.completed ? "is-complete" : ""}`}>
      <div className="today-lesson-copy"><p className="eyebrow">Today&apos;s Lesson · {view.level}</p><h2>{view.title}</h2><p>{view.objective}</p><div className="lesson-facts"><span><Clock3 size={16} /> ~{view.minutes} phút</span><span>{view.activityCount} hoạt động</span>{view.reviewCount > 0 && <span><RotateCcw size={15} /> {view.reviewCount} nội dung Smart Review</span>}</div>{view.progress > 0 && <div className="home-lesson-progress"><span><i style={{ width: `${view.progress}%` }} /></span><small>Đã hoàn thành {view.progress}%</small></div>}</div>
      <div className="today-lesson-action"><span className="coach-orb">{view.completed ? <Check size={28} /> : <Sparkles size={27} />}</span>{view.completed ? <><strong>Đã hoàn thành hôm nay</strong><Link className="btn-secondary" href="/review">Ôn phần cần nhớ <ArrowRight size={17} /></Link></> : <Link className="btn-primary" href="/learn/daily">{view.progress > 0 ? "Học tiếp" : "Bắt đầu bài học"}<ArrowRight size={17} /></Link>}</div>
    </section>
    <section className="home-progress-strip" aria-label="Tiến bộ gần đây"><div><strong>{view.ready ? view.strongerThisWeek : "—"}</strong><span>nội dung được củng cố trong 7 ngày qua</span></div><Link href="/review"><RotateCcw size={18} /><span><strong>{view.reviewCount} nội dung Smart Review</strong><small>{view.reviewCount ? "Ôn một phiên ngắn" : "Bạn đã ôn xong"}</small></span><ArrowRight size={17} /></Link></section>
    <footer className="home-explore"><Compass size={18} /><span><strong>Muốn tự chọn nội dung?</strong><small>Khám phá Vocabulary, Sentence, 4 kỹ năng, Grammar và IPA.</small></span><Link href="/learn">Mở Learn <ArrowRight size={16} /></Link></footer>
  </main>;
}
