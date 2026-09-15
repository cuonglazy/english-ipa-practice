import type { Metadata } from "next";
import { PortalRouter } from "@/components/portal/PortalRouter";

export const metadata: Metadata = { title: "Center Portal" };
export default function PortalPage() { return <PortalRouter />; }
