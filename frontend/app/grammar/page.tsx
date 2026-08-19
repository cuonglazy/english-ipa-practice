import type { Metadata } from "next";
import { GrammarHub } from "@/components/GrammarHub";

export const metadata: Metadata = { title: "Grammar Hub" };
export default function GrammarPage() { return <GrammarHub />; }
