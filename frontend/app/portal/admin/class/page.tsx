import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminClassDetail } from "@/components/portal/admin/AdminClassDetail";
import { PortalState } from "@/components/portal/PortalState";

export const metadata: Metadata = { title: "Class Detail | Admin Portal" };

export default function AdminClassDetailPage() {
  return <Suspense fallback={<PortalState kind="loading" />}><AdminClassDetail /></Suspense>;
}
