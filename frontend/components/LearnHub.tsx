"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, AudioLines, BookOpen, BookOpenCheck, Brain, Compass, Languages, Mic2, PencilLine, Sparkles, TextQuote, WholeWord } from "lucide-react";
import { localLearningProviders } from "@/lib/learning/providers";
import { getContentProgress, getCurrentUser, getDailyLessonSession, getLearningHistory, getPracticeResults, getProfile, getSmartReviewItems } from "@/lib/storage";

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const languagePaths = [
  { label: "Vocabulary", copy: "Xây nền từ vựng theo chủ đề", href: "/practice?target=vocabulary", icon: WholeWord, tone: "violet" },
  { label: "Sentence", copy: "Học câu và cách dùng trong ngữ cảnh", href: "/practice?target=sentence", icon: TextQuote, tone: "blue" },
  { label: "Grammar", copy: "Cấu trúc và bài luyện theo CEFR", href: "/grammar", icon: BookOpenCheck, tone: "amber" },
];

const skillPaths = [
  { label: "Listening", copy: "Listening là mục tiêu chính", href: "/practice?target=skill&skill=listening", icon: AudioLines, tone: "teal" },
  { label: "Speaking / Conversation", copy: "Hội thoại theo tình huống, tối đa 8 lượt", href: "/learn/conversation", icon: Mic2, tone: "blue" },
  { label: "Reading", copy: "Reading là mục tiêu chính", href: "/practice?target=skill&skill=reading", icon: BookOpen, tone: "amber" },
  { label: "Writing", copy: "Writing là mục tiêu chính", href: "/practice?target=skill&skill=writing", icon: PencilLine, tone: "rose" },
];

const exploreTools = [
  { label: "Lộ trình A1–C2", copy: "Xem mục tiêu và kế hoạch học", href: "/roadmap", icon: Compass },
  { label: "Quiz Studio", copy: "Tạo hoặc tham gia quiz lớp học", href: "/quiz", icon: Brain },
];

export function LearnHub() {
  const [level, setLevel] = useState("A1");
  const [lessonLabel, setLessonLabel] = useState("Bắt đầu bài hôm nay");
  const [lesson, setLesson] = useState({ title: "Everyday English", objective: "Một bài học ngắn được sắp xếp theo trình độ của bạn.", minutes: 7, count: 10 });

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { void (async () => {
      const profile = getProfile();
      const user = getCurrentUser();
      const review = getSmartReviewItems();
      const date = today();
      const session = getDailyLessonSession(date);
      const plan = session?.planSnapshot ?? await localLearningProviders.lessonPlanner.build({ date, level: profile.currentLevel, goal: profile.learningGoal, userSeed: user?.id ?? "guest", progress: getContentProgress(), reviewIds: review.map((item) => item.contentId), results: getPracticeResults(), history: getLearningHistory().recent, now: Date.now() });
      if (!active) return;
      setLevel(plan.level);
      setLesson({ title: plan.title, objective: plan.objective, minutes: plan.estimatedMinutes, count: plan.activities.length });
      setLessonLabel(session && !session.completedAt && session.activityIndex > 0 ? "Học tiếp" : session?.completedAt ? "Ôn lại bài hôm nay" : "Bắt đầu bài hôm nay");
    })(); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  return <main className="page-wrap learn-hub">
    <header className="learn-hub-header"><div><p className="eyebrow">Learn</p><h1>Bạn muốn luyện gì?</h1><p>Học theo bài Coach đề xuất, hoặc chọn một kỹ năng khi bạn muốn tập trung.</p></div><span>{level}</span></header>

    <section className="learn-daily-card"><div className="coach-orb"><Sparkles size={23} /></div><div><p className="eyebrow">Today’s lesson · {level} · ~{lesson.minutes} phút</p><h2>{lesson.title}</h2><p>{lesson.objective} {lesson.count} hoạt động ngắn.</p><div className="learn-arc"><span>Learn<small>làm quen</small></span><i /><span>Use<small>sử dụng</small></span><i /><span>Remember<small>nhớ lại</small></span></div></div><Link className="btn-primary" href="/learn/daily">{lessonLabel}<ArrowRight size={17} /></Link></section>

    <section className="practice-skill-section"><header><p className="eyebrow">Build your English</p><h2>Xây nền tiếng Anh</h2></header><div className="learn-skill-grid">{languagePaths.map(({ icon: Icon, ...path }) => <Link href={path.href} className={`learn-skill-card ${path.tone}`} key={path.label}><span><Icon size={21} /></span><div><h3>{path.label}</h3><p>{path.copy}</p></div><ArrowRight size={17} /></Link>)}</div></section>
    <section className="practice-skill-section"><header><p className="eyebrow">Practice a skill</p><h2>Chọn kỹ năng cần tập trung</h2></header><div className="learn-skill-grid">{skillPaths.map(({ icon: Icon, ...path }) => <Link href={path.href} className={`learn-skill-card ${path.tone}`} key={path.label}><span><Icon size={21} /></span><div><h3>{path.label}</h3><p>{path.copy}</p></div><ArrowRight size={17} /></Link>)}</div></section>
    <section className="practice-skill-section pronunciation-entry"><header><p className="eyebrow">Pronunciation</p><h2>Luyện phát âm</h2></header><div className="learn-skill-grid"><Link href="/ipa" className="learn-skill-card violet"><span><Languages size={21} /></span><div><h3>Pronunciation / IPA</h3><p>44 âm và bài luyện phát âm</p></div><ArrowRight size={17} /></Link></div></section>
    <section className="explore-tools"><header><p className="eyebrow">Explore</p><h2>Công cụ học thêm</h2></header><div>{exploreTools.map(({ icon: Icon, ...tool }) => <Link href={tool.href} key={tool.label}><Icon size={19} /><span><strong>{tool.label}</strong><small>{tool.copy}</small></span><ArrowRight size={16} /></Link>)}</div></section>
  </main>;
}
