import type { Metadata } from "next";
import { TeacherClassList } from "@/components/portal/teacher/TeacherClassList";

export const metadata: Metadata = { title: "My Classes | EVOLVE Center" };
export default function TeacherClassesPage() { return <TeacherClassList />; }
