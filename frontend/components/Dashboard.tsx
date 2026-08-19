"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, AudioLines, BookOpenCheck, CheckCircle2, Flame, Sparkles, Target, Trophy } from "lucide-react";
import { calculateStats, getCurrentUser, getPracticeResults, getProfile, type PublicUser } from "@/lib/storage";
import { learningGoals, type CefrLevel, type LearningGoalId } from "@/lib/roadmap";

export function Dashboard() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [displayName, setDisplayName] = useState("bạn");
  const [dailyGoal, setDailyGoal] = useState(15);
  const [todayCount, setTodayCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [stats, setStats] = useState(() => calculateStats([]));
  const [currentLevel, setCurrentLevel] = useState<CefrLevel>("A1");
  const [learningGoal, setLearningGoal] = useState<LearningGoalId>("foundation");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const currentUser = getCurrentUser();
      const profile = getProfile();
      const results = getPracticeResults();
      const today = new Date().toISOString().slice(0, 10);
      setUser(currentUser);
      setDisplayName(currentUser ? (profile.displayName.split(" ").at(-1) || profile.displayName) : "bạn");
      setDailyGoal(profile.dailyGoal);
      setCurrentLevel(profile.currentLevel);
      setLearningGoal(profile.learningGoal);
      setTodayCount(results.filter((item) => new Date(item.createdAt).toISOString().slice(0, 10) === today).length);
      setReviewCount(results.filter((item) => !item.correct).length);
      setStats(calculateStats(results));
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const goalPercent = Math.min(100, Math.round((todayCount / Math.max(dailyGoal, 1)) * 100));
  const chartHeights = useMemo(() => [24, 42, 34, 60, 49], []);
  const goalLabel = learningGoals.find((item) => item.id === learningGoal)?.label ?? "Giao tiếp từ đầu";

  return <div className="page-wrap dashboard-v2">
    <header className="dashboard-header">
      <div><p className="eyebrow">Learning dashboard</p><h1>Chào {displayName}, sẵn sàng tiến bộ chứ?</h1><span className="wave-hello">👋</span><p>Một kế hoạch nhỏ mỗi ngày sẽ đưa tiếng Anh vào đời sống thật của bạn.</p></div>
      <div className="dashboard-account">{!user && <Link className="login-compact" href="/login">Đăng<br />nhập</Link>}<div className="account-copy"><strong>{user?.name || "Khách học"}</strong><small>{user ? (user.role === "teacher" ? "Giáo viên" : "Đang lưu tiến độ") : "Chưa đăng nhập"}</small></div><Link className="avatar" href={user ? "/settings" : "/login"}>{user ? user.name.slice(0, 1).toLocaleUpperCase("vi") : "E"}</Link></div>
    </header>

    <section className="daily-goal-row">
      <div><p className="eyebrow">Mục tiêu hôm nay</p><h2>Hoàn thành {dailyGoal} hoạt động ngắn</h2><p>Ưu tiên 10 phút Listening và ôn {Math.max(3, reviewCount)} mục đang đến hạn.</p></div>
      <div className="goal-mini-ring" style={{ "--progress": `${goalPercent * 3.6}deg` } as React.CSSProperties}><span>{ready ? goalPercent : 0}%</span></div>
    </section>

    <section className="dashboard-stat-grid" aria-label="Thống kê học tập">
      <article><span className="stat-icon indigo"><Target aria-hidden="true" size={18} /></span><p><strong>{ready ? stats.total : "—"}</strong><small>Câu đã luyện</small></p></article>
      <article><span className="stat-icon teal"><CheckCircle2 aria-hidden="true" size={18} /></span><p><strong>{ready ? `${stats.accuracy}%` : "—"}</strong><small>Độ chính xác</small></p></article>
      <article><span className="stat-icon amber"><Flame aria-hidden="true" size={18} /></span><p><strong>{ready ? stats.activeDays : "—"}</strong><small>Chuỗi ngày học</small></p></article>
      <article><span className="stat-icon purple"><Trophy aria-hidden="true" size={18} /></span><p><strong>{ready ? stats.xp : "—"}</strong><small>XP tích lũy</small></p></article>
    </section>

    <section className="dashboard-section">
      <div className="dashboard-section-heading"><div><h2>Lối tắt học tập</h2><p>Chọn hoạt động phù hợp với năng lượng của bạn lúc này.</p></div></div>
      <div className="learning-shortcuts">
        <article className="shortcut-card core"><Sparkles className="shortcut-icon" aria-hidden="true" /><p>4 kỹ năng cốt lõi</p><h3>Học tiếng Anh toàn diện</h3><span>Listening · Speaking · Reading · Writing<br />trong một lộ trình liên thông.</span><Link href="/practice">Bắt đầu học <ArrowRight size={15} /></Link></article>
        <article className="shortcut-card review"><BookOpenCheck className="shortcut-icon" aria-hidden="true" /><p>Spaced repetition</p><h3>Ôn đúng phần đang yếu</h3><span>{reviewCount || 3} mục cần ôn hôm nay, được ưu tiên theo<br />lịch sử lỗi sai.</span><Link href={user ? "/review" : "/login?next=/review"}>Ôn ngay <ArrowRight size={15} /></Link></article>
        <article className="shortcut-card analytics"><Target className="shortcut-icon" aria-hidden="true" /><p>Learning analytics</p><h3>Nhìn thấy tiến bộ</h3><div className="mini-chart" aria-label="Biểu đồ tiến độ">{chartHeights.map((height, index) => <i style={{ height: `${height}%` }} key={index} />)}</div><Link href={user ? "/analytics" : "/login?next=/analytics"}>Xem chi tiết <ArrowRight size={15} /></Link></article>
      </div>
    </section>

    <section className="dashboard-section recommendation-section">
      <div className="dashboard-section-heading"><div><h2>Kế hoạch đề xuất · {currentLevel}</h2><p>{goalLabel} · một phiên cân bằng khoảng 20 phút.</p></div><Link href="/roadmap">Xem lộ trình</Link></div>
      <div className="recommendation-grid">
        <Link href="/practice?skill=listening"><span className="recommend-icon listening"><AudioLines aria-hidden="true" size={19} /></span><p><strong>Listening · Daily conversations</strong><small>Nghe chính tả · 10 hoạt động</small></p><b>10 phút</b><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/grammar"><span className="recommend-icon grammar"><BookOpenCheck aria-hidden="true" size={19} /></span><p><strong>Grammar · Present Perfect</strong><small>Khái niệm và bài tập ngắn</small></p><b>7 phút</b><ArrowRight aria-hidden="true" size={17} /></Link>
      </div>
    </section>
  </div>;
}
