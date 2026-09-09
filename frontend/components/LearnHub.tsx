"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, AudioLines, BookOpen, BookOpenCheck, Brain, Compass, Languages, Mic2, PencilLine, TextQuote, WholeWord } from "lucide-react";
import { Badge, SectionHeading } from "./ui/Primitives";
import { DailyLessonPreview } from "./ui/DailyLessonPreview";
import { localLearningProviders } from "@/lib/learning/providers";
import { getContentProgress, getCurrentUser, getDailyLessonSession, getLearningHistory, getPracticeResults, getProfile, getSmartReviewItems } from "@/lib/storage";

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const languagePaths = [
  { label: "Vocabulary", copy: "Gặp từ mới, nhớ từ quen, học theo chủ đề.", href: "/practice?target=vocabulary", icon: WholeWord },
  { label: "Sentence", copy: "Ghép từ thành câu, dùng đúng ngữ cảnh.", href: "/practice?target=sentence", icon: TextQuote },
  { label: "Grammar", copy: "Hiểu cấu trúc qua ví dụ và bài luyện.", href: "/grammar", icon: BookOpenCheck },
];

const skillPaths = [
  { label: "Listening", copy: "Nghe và hiểu ý chính.", href: "/practice?target=skill&skill=listening", icon: AudioLines },
  { label: "Speaking / Conversation", copy: "Tập phản hồi qua hội thoại viết theo tình huống.", href: "/learn/conversation", icon: Mic2 },
  { label: "Reading", copy: "Đọc hiểu trong ngữ cảnh.", href: "/practice?target=skill&skill=reading", icon: BookOpen },
  { label: "Writing", copy: "Diễn đạt ý bằng câu của bạn.", href: "/practice?target=skill&skill=writing", icon: PencilLine },
];

const exploreTools = [
  { label: "Lộ trình A1–C2", copy: "Xem mục tiêu và kế hoạch học", href: "/roadmap", icon: Compass },
  { label: "Quiz Studio", copy: "Tạo hoặc tham gia quiz lớp học", href: "/quiz", icon: Brain },
];

export function LearnHub() {
  const [level, setLevel] = useState("A1");
  const [lesson, setLesson] = useState({ title: "Everyday English", objective: "Một bài học ngắn được sắp xếp theo trình độ của bạn.", minutes: 7, activityCount: 10, current: 0, completed: false });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { void (async () => {
      setError(false);
      try {
      const profile = getProfile();
      const user = getCurrentUser();
      const review = getSmartReviewItems();
      const date = today();
      const session = getDailyLessonSession(date);
      const plan = session?.planSnapshot ?? await localLearningProviders.lessonPlanner.build({ date, level: profile.currentLevel, goal: profile.learningGoal, userSeed: user?.id ?? "guest", progress: getContentProgress(), reviewIds: review.map((item) => item.contentId), results: getPracticeResults(), history: getLearningHistory().recent, now: Date.now() });
      if (!active) return;
      setLevel(plan.level);
      setLesson({ title: plan.title, objective: plan.objective, minutes: plan.estimatedMinutes, activityCount: session?.activityOrder.length || plan.activities.length, current: session?.activityIndex ?? 0, completed: Boolean(session?.completedAt) });
      setReady(true);
      } catch { if (active) setError(true); }
    })(); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [attempt]);

  return <main className="v3-page v3-learn">
    <header className="v3-page-header"><div><p className="v3-eyebrow">Learn</p><h1>Từng bước, giỏi hơn mỗi ngày.</h1><p>Bắt đầu từ bài hôm nay, hoặc dành thời gian cho điều bạn muốn luyện.</p></div>{ready && <Badge>Trình độ {level}</Badge>}</header>
    <section aria-labelledby="recommended-heading"><SectionHeading id="recommended-heading" eyebrow="Recommended" title="Dành cho bạn hôm nay" /><DailyLessonPreview lesson={{ ...lesson, level }} ready={ready} error={error} onRetry={() => setAttempt((value) => value + 1)} compact /></section>
    <section className="v3-section" aria-labelledby="build-heading"><SectionHeading id="build-heading" eyebrow="Build your English" title="Xây nền tiếng Anh" /><div className="v3-path-grid">{languagePaths.map(({ icon: Icon, ...path }) => <Link href={path.href} className="v3-path-card" key={path.label}><span className="v3-icon-tile"><Icon size={23} aria-hidden="true" /></span><h3>{path.label}</h3><p>{path.copy}</p><ArrowRight className="v3-path-arrow" size={18} aria-hidden="true" /></Link>)}</div></section>
    <section className="v3-section" aria-labelledby="skills-heading"><SectionHeading id="skills-heading" eyebrow="Practice a skill" title="Luyện một kỹ năng" /><div className="v3-path-grid v3-skills-grid">{skillPaths.map(({ icon: Icon, ...path }) => <Link href={path.href} className="v3-path-card is-skill" key={path.label}><span className="v3-icon-tile"><Icon size={22} aria-hidden="true" /></span><h3>{path.label}</h3><p>{path.copy}</p><ArrowRight className="v3-path-arrow" size={17} aria-hidden="true" /></Link>)}</div></section>
    <section className="v3-section" aria-labelledby="ipa-heading"><SectionHeading id="ipa-heading" eyebrow="Pronunciation" title="Bắt đầu từ từng âm" /><Link href="/ipa" className="v3-destination-row v3-panel"><span className="v3-icon-tile"><Languages size={23} aria-hidden="true" /></span><span><strong>Pronunciation / IPA</strong><small>Làm quen 44 âm tiếng Anh và luyện phát âm theo mẫu.</small></span><ArrowRight size={19} aria-hidden="true" /></Link></section>
    <section className="v3-section" aria-labelledby="tools-heading"><SectionHeading id="tools-heading" eyebrow="Explore" title="Công cụ học thêm" /><div className="v3-tools">{exploreTools.map(({ icon: Icon, ...tool }) => <Link className="v3-destination-row" href={tool.href} key={tool.label}><Icon size={21} aria-hidden="true" /><span><strong>{tool.label}</strong><small>{tool.copy}</small></span><ArrowRight size={17} aria-hidden="true" /></Link>)}</div></section>
  </main>;
}
