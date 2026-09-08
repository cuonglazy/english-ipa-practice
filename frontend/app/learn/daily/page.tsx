import type { Metadata } from "next";
import { GuidedLesson } from "@/components/GuidedLesson";

export const metadata: Metadata = { title: "Today’s Lesson" };
export default function DailyLessonPage() { return <GuidedLesson />; }
