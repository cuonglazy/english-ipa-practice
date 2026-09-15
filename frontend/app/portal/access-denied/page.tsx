import type { Metadata } from "next";
import { AccessDeniedPage } from "@/components/portal/AccessDeniedPage";

export const metadata: Metadata = { title: "Portal Access" };
export default function PortalAccessDeniedPage() { return <AccessDeniedPage />; }
