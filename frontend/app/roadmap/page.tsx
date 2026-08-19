import type { Metadata } from "next";
import { RoadmapAdvisor } from "@/components/RoadmapAdvisor";

export const metadata: Metadata = { title: "Lộ trình tiếng Anh A1–C2", description: "Tư vấn lộ trình học tiếng Anh theo CEFR và mục tiêu cá nhân." };

export default function RoadmapPage() {
  return <RoadmapAdvisor />;
}
