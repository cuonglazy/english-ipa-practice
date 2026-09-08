import type { Metadata } from "next";
import { ReviewSession } from "@/components/ReviewSession";
export const metadata: Metadata = { title: "Smart Review" };
export default function ReviewSessionPage() { return <ReviewSession />; }
