import type { Metadata } from "next";
import { QuizPlayer } from "@/components/QuizPlayer";
export const metadata: Metadata = { title: "Làm quiz" };
export default function QuizPlayPage() { return <QuizPlayer />; }
