import type { Metadata } from "next";
import { PortalLanding } from "@/components/portal/PortalLanding";

export const metadata: Metadata = { title: "Admin Portal" };
export default function AdminPortalPage() { return <PortalLanding area="admin" />; }
