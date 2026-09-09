"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, Bookmark, CalendarDays, Compass, Flame, Settings, Trophy, UserRound } from "lucide-react";
import { ActionLink, Badge, InlineState, SectionHeading } from "./ui/Primitives";
import { WeeklyActivity } from "./ui/WeeklyActivity";
import { buildActivityDays, type ActivityDay } from "./ui/activity";
import { createLookupStorage } from "@/lib/lookup/storage";
import type { SavedWord } from "@/lib/lookup/types";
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
  const [snapshot, setSnapshot] = useState({ ready: false, name: "Khách học", level: "A1", total: 0, accuracy: 0, mastered: 0, review: 0, streak: 0, weekly: 0, activeDays: 0, recentLearningDays: 0, history: [] as LearningSessionHistory[], days: [] as ActivityDay[], words: [] as SavedWord[], signedIn: false });
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setError(false);
      try {
      const user = getCurrentUser();
      const profile = getProfile();
      const results = getPracticeResults();
      const stats = calculateStats(results);
      const analytics = getLearningAnalytics();
      const now = Date.now();
      const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
      const history = getLearningHistory().recent;
      let lookupStore: Storage | null = null;
      try { lookupStore = window.localStorage; } catch { /* A profile remains readable without lookup storage. */ }
      setSnapshot({ ready: true, name: user?.name ?? "Khách học", level: profile.currentLevel, total: stats.total, accuracy: stats.accuracy, mastered: analytics.mastered, review: analytics.needsReview, streak: calculateCurrentStreak(results), weekly: results.filter((item) => item.createdAt >= weekAgo).length, activeDays: stats.activeDays, recentLearningDays: learningDaysInWindow(history, now), history: history.slice(0, 5), days: buildActivityDays(results.map((item) => item.createdAt), history.map((item) => item.date), new Date(now)), words: createLookupStorage(lookupStore, user?.id ?? "guest").words(), signedIn: Boolean(user) });
      } catch { setError(true); }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [attempt]);

  return <main className="v3-page v3-me">
    <header className="v3-profile"><span className="v3-profile-avatar"><UserRound size={30} aria-hidden="true" /></span><div><p className="v3-eyebrow">Me · Hành trình của bạn</p><h1>{snapshot.ready ? snapshot.name : "Hồ sơ học tập"}</h1><p>{snapshot.signedIn ? "Mỗi lần quay lại, bạn đang đi xa hơn một chút." : "Một hành trình tiếng Anh, theo nhịp của riêng bạn."}</p></div>{snapshot.ready && <Badge>Trình độ {snapshot.level}</Badge>}</header>
    {error ? <InlineState kind="error" title="Chưa đọc được hồ sơ" action={<button className="btn-secondary" onClick={() => setAttempt((value) => value + 1)}>Thử lại</button>}>Không có dữ liệu nào bị đặt lại. Hãy thử tải hồ sơ một lần nữa.</InlineState> : !snapshot.ready ? <InlineState kind="loading" title="Đang mở hành trình của bạn" /> : <>
      {!snapshot.signedIn && <div className="v3-guest-note"><p>Đăng nhập để lưu hành trình học theo tài khoản trên thiết bị này.</p><ActionLink href="/login?next=/me" variant="secondary">Đăng nhập</ActionLink></div>}
      <section className="v3-profile-week v3-panel" aria-labelledby="profile-week-title"><div><h2 id="profile-week-title"><Flame size={20} aria-hidden="true" />{snapshot.streak} ngày liên tiếp</h2><p>{snapshot.weekly} hoạt động trong 7 ngày gần nhất</p><span><CalendarDays size={16} aria-hidden="true" />{snapshot.activeDays} ngày đã học</span></div><WeeklyActivity days={snapshot.days} /></section>
      <section className="v3-section" aria-labelledby="progress-heading"><SectionHeading id="progress-heading" eyebrow="Progress" title="Những bước tiến của bạn" /><dl className="v3-learning-stats"><div><dt>Nội dung đã nhớ chắc</dt><dd>{snapshot.mastered}</dd></div><div><dt>Nội dung cần xem lại</dt><dd>{snapshot.review}</dd></div><div><dt>Hoạt động hoàn thành</dt><dd>{snapshot.total}</dd></div></dl>{snapshot.total > 0 && <p className="v3-supporting">Bạn trả lời đúng {snapshot.accuracy}% trên tổng hoạt động. Chi tiết theo kỹ năng ở Phân tích học tập.</p>}</section>
      <section className="v3-section" aria-labelledby="history-heading"><SectionHeading id="history-heading" eyebrow="Learning history" title="Những bài học gần đây" />{snapshot.history.length ? <><p className="v3-supporting">Bạn đã hoàn thành bài học trong {snapshot.recentLearningDays} ngày của 7 ngày gần nhất.</p><ol className="v3-history">{snapshot.history.map((session) => <li key={session.id}><time dateTime={session.date}>{historyDateLabel(session.date)}</time><div><strong>{session.theme}</strong><p>{Math.max(1, Math.round(session.durationSeconds / 60))} phút · {session.correctActivities}/{session.activityCount} hoạt động đúng</p></div><span>{session.recoveredContentIds.length > 0 ? `${session.recoveredContentIds.length} lỗi đã sửa` : `${session.strengthenedContentIds.length} nội dung tốt hơn`}</span></li>)}</ol></> : <InlineState title="Hành trình đang chờ bước đầu tiên" action={<ActionLink href="/learn/daily" variant="quiet">Mở bài hôm nay</ActionLink>}>Bài học đã hoàn thành sẽ xuất hiện ở đây.</InlineState>}</section>
      <section className="v3-section v3-saved-preview" aria-labelledby="saved-heading"><SectionHeading id="saved-heading" eyebrow="My Words" title="Từ bạn muốn nhớ"><Badge><Bookmark size={15} aria-hidden="true" />{snapshot.words.length} từ đã lưu</Badge></SectionHeading>{snapshot.words.length ? <ul>{snapshot.words.slice(0, 4).map((word) => <li key={word.id}><strong lang="en">{word.entry.word}</strong><span>{word.entry.meaningVi ?? word.entry.senses[0]?.definition ?? "Đã lưu để xem lại"}</span></li>)}</ul> : <p className="v3-supporting">Gặp một từ hay? Tra từ rồi chọn “Lưu vào My Words”.</p>}<p className="v3-supporting">Mở “Tra từ & dịch” trên thanh điều hướng → “Từ đã lưu” để xem và quản lý. Lưu từ chưa được tính là đã học.</p></section>
    </>}
    <section className="v3-section" aria-labelledby="personal-heading"><SectionHeading id="personal-heading" eyebrow="Your space" title="Không gian của bạn" /><div className="v3-personal-links"><Link className="v3-destination-row" href="/analytics"><BarChart3 size={21} /><span><strong>Phân tích học tập</strong><small>Hiểu rõ tiến bộ theo từng kỹ năng.</small></span><ArrowRight size={18} /></Link><Link className="v3-destination-row" href="/roadmap"><Compass size={21} /><span><strong>Lộ trình của bạn</strong><small>Cấp độ hiện tại và mục tiêu tiếp theo.</small></span><ArrowRight size={18} /></Link><Link className="v3-destination-row" href="/leaderboard"><Trophy size={21} /><span><strong>Bảng xếp hạng quiz</strong><small>Kết quả những lớp học đã tham gia.</small></span><ArrowRight size={18} /></Link><Link className="v3-destination-row" href="/settings"><Settings size={21} /><span><strong>Cài đặt & giọng đọc</strong><small>Trình độ, mục tiêu, giọng Anh/Việt và tài khoản.</small></span><ArrowRight size={18} /></Link></div></section>
  </main>;
}
