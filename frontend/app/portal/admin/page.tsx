import type { Metadata } from "next";
import { AdminOverview } from "@/components/portal/admin/AdminOverview";

export const metadata: Metadata = { title: "Admin Portal" };
export default function AdminPortalPage() { return <AdminOverview />; }
