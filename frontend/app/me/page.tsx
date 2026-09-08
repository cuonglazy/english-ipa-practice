import type { Metadata } from "next";
import { MeHub } from "@/components/MeHub";

export const metadata: Metadata = { title: "Me" };
export default function MePage() { return <MeHub />; }
