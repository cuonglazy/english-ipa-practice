import type { Metadata } from "next";
import { AdminClasses } from "@/components/portal/admin/AdminClasses";

export const metadata: Metadata = { title: "Classes | Admin Portal" };

export default function AdminClassesPage() {
  return <AdminClasses />;
}
