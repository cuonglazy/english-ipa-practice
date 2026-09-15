import type { Metadata } from "next";
import { PortalLogin } from "@/components/portal/PortalLogin";

export const metadata: Metadata = { title: "Portal Sign In" };
export default function PortalLoginPage() { return <PortalLogin />; }
