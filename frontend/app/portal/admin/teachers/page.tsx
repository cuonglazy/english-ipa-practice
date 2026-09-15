import type { Metadata } from "next";
import { AdminTeachers } from "@/components/portal/admin/AdminTeachers";

export const metadata: Metadata = { title: "Teachers | Admin Portal" };

export default function AdminTeachersPage() {
  return <AdminTeachers />;
}
