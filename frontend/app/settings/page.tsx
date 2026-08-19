import type { Metadata } from "next";
import { SettingsPanel } from "@/components/SettingsPanel";
export const metadata: Metadata = { title: "Cài đặt" };
export default function SettingsPage() { return <SettingsPanel />; }
