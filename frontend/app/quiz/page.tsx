import type { Metadata } from "next";
import { QuizStudio } from "@/components/QuizStudio";
export const metadata: Metadata = { title: "Quiz Studio" };
export default function QuizPage() { return <QuizStudio />; }
