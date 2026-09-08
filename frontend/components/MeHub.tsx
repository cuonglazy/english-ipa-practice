"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, CalendarDays, Compass, Flame, Settings, Trophy, UserRound } from "lucide-react";
import { learningDaysInWindow } from "@/lib/learning/learningHistory";
import { calculateCurrentStreak, calculateStats, getCurrentUser, getLearningAnalytics, getLearningHistory, getPracticeResults, getProfile, type LearningSessionHistory } from "@/lib/storage";

function historyDateLabel(date: string) {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  return date === todayKey ? "Hôm nay" : date === yesterdayKey ? "Hôm qua" : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(new Date(`${date}T12:00:00`));
}

export function MeHub() {
  const [snapshot, setSnapshot] = useState({ name: "Khách học", level: "A1", total: 0, accuracy: 0, mastered: 0, review: 0, streak: 0, weekly: 0, activeDays: 0, recentLearningDays: 0, history: [] as LearningSessionHistory[], signedIn: false });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const user = getCurrentUser();
      const profile = getProfile();
      const results = getPracticeResults();
      const stats = calculateStats(results);
      const analytics = getLearningAnalytics();
      const now = Date.now();
      const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
      const history = getLearningHistory().recent;
      setSnapshot({ name: user?.name ?? "Khách học", level: profile.currentLevel, total: stats.total, accuracy: stats.accuracy, mastered: analytics.mastered, review: analytics.needsReview, streak: calculateCurrentStreak(results), weekly: results.filter((item) => item.createdAt >= weekAgo).length, activeDays: stats.activeDays, recentLearningDays: learningDaysInWindow(history, now), history: history.slice(0, 5), signedIn: Boolean(user) });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return <main className="page-wrap me-hub">
    <header className="me-profile-card card-panel"><span className="me-avatar"><UserRound size={28} /></span><div><p className="eyebrow">Me</p><h1>{snapshot.name}</h1><p>{snapshot.signedIn ? "Tiến độ và lựa chọn học tập đang được lưu trên thiết bị này." : "Đăng nhập để bắt đầu lưu hành trình học cá nhân."}</p></div><b>{snapshot.level}</b></header>

    <section className="me-week-card"><div><Flame size={22} /><span><strong>{snapshot.streak} ngày liên tiếp</strong><small>{snapshot.weekly} hoạt động trong 7 ngày gần nhất</small></span></div><div><CalendarDays size={20} /><span><strong>{snapshot.activeDays} ngày đã học</strong><small>{snapshot.total ? `Độ chính xác tổng quan ${snapshot.accuracy}%` : "Hãy hoàn thành bài đầu tiên"}</small></span></div></section>

    <section className="me-progress-overview"><header><p className="eyebrow">Progress</p><h2>Nội dung của bạn đang tiến triển thế nào?</h2></header><div><article><strong>{snapshot.mastered}</strong><span>nội dung đã nhớ chắc</span></article><article><strong>{snapshot.review}</strong><span>nội dung cần xem lại</span></article><article><strong>{snapshot.total}</strong><span>hoạt động đã hoàn thành</span></article></div></section>

    {snapshot.history.length > 0 && <section className="learning-history-section"><header><p className="eyebrow">Learning history</p><h2>Bạn đã học {snapshot.recentLearningDays} ngày trong 7 ngày gần đây</h2></header><div className="learning-history-list">{snapshot.history.map((session) => <article key={session.id}><time>{historyDateLabel(session.date)}</time><span><strong>{session.theme}</strong><small>{Math.max(1, Math.round(session.durationSeconds / 60))} phút · {session.correctActivities}/{session.activityCount} hoạt động</small></span><b>{session.recoveredContentIds.length > 0 ? `${session.recoveredContentIds.length} lỗi đã sửa` : `${session.strengthenedContentIds.length} nội dung tốt hơn`}</b></article>)}</div></section>}

    <section className="me-link-list"><Link href="/analytics"><BarChart3 /><span><strong>Phân tích học tập</strong><small>Xem độ chính xác và xu hướng theo kỹ năng.</small></span><ArrowRight /></Link><Link href="/roadmap"><Compass /><span><strong>Lộ trình của bạn</strong><small>Xem cấp độ CEFR và mục tiêu tiếp theo.</small></span><ArrowRight /></Link><Link href="/leaderboard"><Trophy /><span><strong>Bảng xếp hạng</strong><small>Xem kết quả các quiz đã tham gia.</small></span><ArrowRight /></Link><Link href="/settings"><Settings /><span><strong>Cài đặt</strong><small>Trình độ, mục tiêu, giọng đọc và tài khoản.</small></span><ArrowRight /></Link></section>
  </main>;
}
