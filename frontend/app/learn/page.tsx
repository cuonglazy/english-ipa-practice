import type { Metadata } from "next";
import { LearnHub } from "@/components/LearnHub";

export const metadata: Metadata = { title: "Learn" };
export default function LearnPage() { return <LearnHub />; }
