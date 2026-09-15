import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalState } from "@/components/portal/PortalState";
import { TeacherClassDetail } from "@/components/portal/teacher/TeacherClassDetail";

export const metadata: Metadata = { title: "Class Detail | EVOLVE Center" };
export default function TeacherClassPage() {
  return <Suspense fallback={<PortalState kind="loading" />}><TeacherClassDetail /></Suspense>;
}
