"use client";

import { useEffect, useState } from "react";
import { skillDefinitions } from "@/lib/catalog";
import { calculateStats, getCurrentUser, getPracticeResults, getProfile } from "@/lib/storage";

export function AnalyticsPanel() {
  const [stats, setStats] = useState(() => calculateStats([]));
  const [weeklyCount, setWeeklyCount] = useState(0);
  const [weeklyGoal, setWeeklyGoal] = useState(105);
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const results = getPracticeResults();
      setSignedIn(Boolean(getCurrentUser()));
      setStats(calculateStats(results));
      setWeeklyCount(results.filter((item) => item.createdAt > Date.now() - 7 * 24 * 60 * 60 * 1000).length);
      setWeeklyGoal(getProfile().dailyGoal * 7);
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const weakest = [...stats.bySkill].filter((item) => item.total > 0).sort((a, b) => a.accuracy - b.accuracy)[0];
  const goalPercent = Math.min(100, Math.round((weeklyCount / Math.max(weeklyGoal, 1)) * 100));
  if (ready && !signedIn) return <div className="page-wrap analytics-page"><header className="page-heading"><div><p className="eyebrow">Learning Progress</p><h1>Biết mình đang tiến bộ ở đâu.</h1><p>Báo cáo được tách riêng theo tài khoản để dữ liệu luôn đúng người.</p></div></header><section className="auth-required card-panel"><span>↗</span><div><p className="eyebrow">Báo cáo cá nhân</p><h2>Đăng nhập để bắt đầu đo tiến độ.</h2><p>Sau mỗi phiên học, EVOLVE sẽ tổng hợp độ chính xác, XP và kỹ năng cần ưu tiên.</p><div><a className="btn-primary" href="/login?next=/analytics">Đăng nhập</a><a className="btn-secondary" href="/practice">Học thử trước</a></div></div></section></div>;
  return <div className="page-wrap analytics-page"><header className="page-heading"><div><p className="eyebrow">Learning Progress</p><h1>Biết mình đang tiến bộ ở đâu.</h1><p>Không chỉ đếm điểm: EVOLVE tách kết quả theo từng kỹ năng để đề xuất bài học tiếp theo.</p></div></header><section className="metrics-grid analytics-metrics"><article className="metric-card"><span>Tổng hoạt động</span><strong>{stats.total}</strong><small>câu đã hoàn thành</small></article><article className="metric-card"><span>Độ chính xác</span><strong>{stats.accuracy}%</strong><small>{stats.correct} câu trả lời đúng</small></article><article className="metric-card"><span>Tổng XP</span><strong>{stats.xp}</strong><small>điểm học tập</small></article><article className="metric-card"><span>Ngày học</span><strong>{stats.activeDays}</strong><small>ngày có hoạt động</small></article></section><section className="analytics-grid"><article className="card-panel skill-report"><div className="section-heading"><div><p className="eyebrow">Kỹ năng</p><h2>Độ chính xác theo kỹ năng</h2></div></div>{stats.bySkill.map((item) => { const definition = skillDefinitions.find((skill) => skill.id === item.skill)!; return <div className="report-row" key={item.skill}><span className="skill-icon" style={{ "--skill-color": definition.color } as React.CSSProperties}>{definition.icon}</span><p><strong>{definition.shortLabel} · {definition.label}</strong><small>{item.total} câu đã làm</small></p><div><span><i style={{ width: `${item.accuracy}%`, background: definition.color }} /></span><b>{item.accuracy}%</b></div></div>; })}</article><aside className="card-panel weekly-goal"><p className="eyebrow">7 ngày gần nhất</p><h2>{weeklyCount}/{weeklyGoal}</h2><p>hoạt động so với mục tiêu tuần</p><div className="goal-ring" style={{ "--progress": `${goalPercent * 3.6}deg` } as React.CSSProperties}><span>{goalPercent}%</span></div><div className="insight-box"><strong>{weakest ? `Nên luyện thêm ${skillDefinitions.find((item) => item.id === weakest.skill)?.shortLabel}` : "Hãy hoàn thành phiên đầu tiên"}</strong><p>{weakest ? `Độ chính xác hiện tại là ${weakest.accuracy}%. Một phiên 10 câu sẽ giúp dữ liệu rõ hơn.` : "EVOLVE sẽ tìm kỹ năng cần ưu tiên sau khi có kết quả."}</p></div></aside></section></div>;
}
