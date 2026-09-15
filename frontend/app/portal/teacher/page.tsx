import type { Metadata } from "next";
import { PortalLanding } from "@/components/portal/PortalLanding";

export const metadata: Metadata = { title: "Teacher Portal" };
export default function TeacherPortalPage() { return <PortalLanding area="teacher" />; }
