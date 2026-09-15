import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalState } from "@/components/portal/PortalState";
import { TeacherAttendance } from "@/components/portal/teacher/TeacherAttendance";

export const metadata: Metadata = { title: "Attendance | EVOLVE Center" };
export default function TeacherAttendancePage() {
  return <Suspense fallback={<PortalState kind="loading" />}><TeacherAttendance /></Suspense>;
}
