import type { Metadata } from "next";
import { TeacherOverview } from "@/components/portal/teacher/TeacherOverview";

export const metadata: Metadata = { title: "Teacher Portal" };
export default function TeacherPortalPage() { return <TeacherOverview />; }
