import type { Metadata } from "next";
import { AuthPanel } from "@/components/AuthPanel";
export const metadata: Metadata = { title: "Đăng ký" };
export default function RegisterPage() { return <AuthPanel mode="register" />; }
