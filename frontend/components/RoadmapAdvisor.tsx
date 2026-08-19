"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpenCheck, Clock3, Compass, Headphones, MessageCircle, PenLine, Sparkles } from "lucide-react";
import { cefrLevels, getRoadmapLevel, learningGoals, roadmapLevels, weeklyPlan, type CefrLevel, type LearningGoalId } from "@/lib/roadmap";

const skillIcons = { listening: Headphones, speaking: MessageCircle, reading: BookOpenCheck, writing: PenLine };
const skillLabels = { listening: "Listening", speaking: "Speaking", reading: "Reading", writing: "Writing" };

export function RoadmapAdvisor() {
  const [level, setLevel] = useState<CefrLevel>("A1");
  const [goal, setGoal] = useState<LearningGoalId>("foundation");
  const [hours, setHours] = useState(5);
  const current = useMemo(() => getRoadmapLevel(level), [level]);
  const selectedGoal = learningGoals.find((item) => item.id === goal) ?? learningGoals[0];
  const pace = weeklyPlan(hours);
  const estimatedWeeks = Math.max(6, Math.round(current.durationWeeks * pace.multiplier));

  return <div className="page-wrap roadmap-page">
    <header className="roadmap-hero">
      <div><p className="eyebrow">EVOLVE Learning Path</p><h1>Biết mình đang ở đâu, học đúng thứ cần học.</h1><p>Lộ trình dựa trên CEFR từ A1 đến C2, cân bằng Nghe – Nói – Đọc – Viết và điều chỉnh theo mục tiêu cùng thời gian của bạn.</p><div className="roadmap-hero-actions"><a className="btn-primary" href="#advisor">Nhận lộ trình <ArrowRight size={17} /></a><a className="btn-secondary" href="#all-levels">Xem A1–C2</a></div></div>
      <aside aria-label="Sáu cấp độ CEFR">{cefrLevels.map((item, index) => <span className={item === level ? "is-current" : ""} key={item}><b>{item}</b><small>{roadmapLevels[index].title}</small></span>)}</aside>
    </header>

    <section className="roadmap-advisor card-panel" id="advisor">
      <div className="roadmap-form">
        <div className="section-heading"><div><p className="eyebrow">Tư vấn nhanh</p><h2>Thiết kế kế hoạch phù hợp với bạn</h2></div><Compass aria-hidden="true" size={28} /></div>
        <fieldset><legend>1. Trình độ hiện tại</legend><div className="level-choice-grid">{cefrLevels.map((item) => <button type="button" className={level === item ? "is-active" : ""} onClick={() => setLevel(item)} key={item}><b>{item}</b><small>{getRoadmapLevel(item).title}</small></button>)}</div></fieldset>
        <label>2. Mục tiêu chính<select className="input-field" value={goal} onChange={(event) => setGoal(event.target.value as LearningGoalId)}>{learningGoals.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        <label>3. Thời gian mỗi tuần<span className="range-value">{hours} giờ</span><input className="roadmap-range" type="range" min="2" max="10" value={hours} onChange={(event) => setHours(Number(event.target.value))} /></label>
      </div>
  <aside className="roadmap-result" aria-live="polite"><span className="roadmap-level-badge">{current.level}</span><p className="eyebrow">Kế hoạch đề xuất</p><h2>{current.title} · {selectedGoal.label}</h2><p>{current.outcome}</p><div className="roadmap-result-stats"><span><Clock3 size={18} /><b>{estimatedWeeks} tuần</b><small>{pace.sessions}</small></span><span><BookOpenCheck size={18} /><b>{current.vocabularyTarget}</b><small>Mục tiêu từ vựng</small></span></div><ul><li>40% thời gian cho kỹ năng trọng tâm của mục tiêu.</li><li>40% luyện hai kỹ năng bổ trợ.</li><li>20% ôn lỗi sai và kiểm tra định kỳ.</li></ul><Link className="btn-primary" href="/practice">Bắt đầu luyện tập <ArrowRight size={17} /></Link><small className="roadmap-note">Nếu chưa biết trình độ, hãy bắt đầu A1 và dùng checkpoint để điều chỉnh sau tuần đầu.</small></aside>
    </section>

    <section className="section-block" id="all-levels"><div className="section-heading"><div><p className="eyebrow">Curriculum map</p><h2>Giáo trình CEFR đầy đủ A1–C2</h2></div><p>Mỗi chặng có đầu ra, bốn kỹ năng, ngữ pháp, chủ đề và checkpoint rõ ràng.</p></div><div className="roadmap-levels">{roadmapLevels.map((item) => <article className="roadmap-level-card card-panel" key={item.level}><header><span>{item.level}</span><div><p>{item.title}</p><h3>{item.description}</h3></div><small>{item.durationWeeks} tuần chuẩn</small></header><div className="roadmap-skills">{Object.entries(item.skills).map(([skill, description]) => { const Icon = skillIcons[skill as keyof typeof skillIcons]; return <span key={skill}><Icon aria-hidden="true" size={17} /><b>{skillLabels[skill as keyof typeof skillLabels]}</b><small>{description}</small></span>; })}</div><div className="roadmap-details"><div><b>Ngữ pháp trọng tâm</b><p>{item.grammar.join(" · ")}</p></div><div><b>Chủ đề</b><p>{item.themes.join(" · ")}</p></div></div><footer><Sparkles aria-hidden="true" size={17} /><span>{item.checkpoint}</span></footer></article>)}</div></section>
  </div>;
}
