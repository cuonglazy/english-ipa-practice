import type { Metadata } from "next";
import { AdminSettings } from "@/components/portal/admin/AdminSettings";

export const metadata: Metadata = { title: "Organization Settings | Admin Portal" };

export default function AdminSettingsPage() {
  return <AdminSettings />;
}
