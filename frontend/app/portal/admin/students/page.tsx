import type { Metadata } from "next";
import { AdminStudents } from "@/components/portal/admin/AdminStudents";

export const metadata: Metadata = { title: "Students | Admin Portal" };

export default function AdminStudentsPage() {
  return <AdminStudents />;
}
