import type { Metadata } from "next";
import type { Viewport } from "next";
import { AppShell } from "@/components/AppShell";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "EVOLVE English Learning",
    template: "%s · EVOLVE",
  },
  description:
    "Luyện tiếng Anh thực tế qua Listening, Speaking, Reading, Writing và tạo quiz cho lớp học.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/Evolve-logo.png",
    shortcut: "/Evolve-logo.png",
    apple: "/Evolve-logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#10172a",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
