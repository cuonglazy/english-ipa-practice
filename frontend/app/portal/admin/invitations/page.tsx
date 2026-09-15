import type { Metadata } from "next";
import { AdminInvitations } from "@/components/portal/admin/AdminInvitations";

export const metadata: Metadata = { title: "Invitations | Admin Portal" };

export default function AdminInvitationsPage() {
  return <AdminInvitations />;
}
