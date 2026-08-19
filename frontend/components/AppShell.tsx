"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpenCheck,
  Compass,
  FlaskConical,
  Home,
  Languages,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { getCurrentUser, getGuestNickname, getPracticeResults, logout, type PublicUser } from "@/lib/storage";
import { applyTheme, getTheme, saveTheme, type ThemeMode } from "@/lib/theme";

type NavigationItem = { href: string; label: string; mobileLabel: string; icon: LucideIcon; badge?: boolean };

const learningNavigation: NavigationItem[] = [
  { href: "/", label: "Tổng quan", mobileLabel: "Home", icon: Home },
  { href: "/practice", label: "Skill Lab", mobileLabel: "Kỹ năng", icon: FlaskConical },
  { href: "/roadmap", label: "Lộ trình A1–C2", mobileLabel: "Lộ trình", icon: Compass },
  { href: "/grammar", label: "Ngữ pháp", mobileLabel: "Ngữ pháp", icon: BookOpenCheck },
  { href: "/review", label: "Ôn tập", mobileLabel: "Ôn tập", icon: RotateCcw, badge: true },
  { href: "/analytics", label: "Tiến độ", mobileLabel: "Tiến độ", icon: BarChart3 },
];

const creativeNavigation: NavigationItem[] = [
  { href: "/quiz", label: "Quiz Studio", mobileLabel: "Quiz", icon: Sparkles },
  { href: "/ipa", label: "Luyện IPA", mobileLabel: "IPA", icon: Languages },
  { href: "/leaderboard", label: "Xếp hạng", mobileLabel: "Hạng", icon: Trophy },
];

const mobileNavigation = [learningNavigation[0], learningNavigation[1], learningNavigation[2], creativeNavigation[0], learningNavigation[4]];

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi") || "E";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [guestName, setGuestName] = useState("");
  const [reviewCount, setReviewCount] = useState(0);
  const [theme, setTheme] = useState<ThemeMode>("dark");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const currentUser = getCurrentUser();
      setUser(currentUser);
      setGuestName(getGuestNickname());
      setReviewCount(currentUser ? getPracticeResults().filter((item) => !item.correct).length : 0);
      const currentTheme = getTheme(); setTheme(currentTheme); applyTheme(currentTheme);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  function signOut() {
    logout();
    setUser(null);
    setGuestName("");
    setReviewCount(0);
    router.replace("/");
    router.refresh();
  }

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme); saveTheme(nextTheme);
  }

  const displayName = user?.name || guestName || "Khách học";

  function renderNavigation(items: NavigationItem[]) {
    return items.map((item) => {
      const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
      const Icon = item.icon;
      return <Link className={`nav-link ${active ? "is-active" : ""}`} href={item.href} key={item.href}><span className="nav-icon"><Icon aria-hidden="true" size={18} strokeWidth={1.9} /></span><span>{item.label}</span>{item.badge && reviewCount > 0 && <b className="nav-badge">{Math.min(reviewCount, 99)}</b>}</Link>;
    });
  }

  return <div className="app-shell">
    <aside className="desktop-sidebar">
      <Link className="brand" href="/" aria-label="EVOLVE home"><Image className="brand-logo" src="/Evolve-logo.png" alt="" width={38} height={38} priority unoptimized /><span><strong>EVOLVE</strong><small>Learn with purpose</small></span></Link>
      <nav className="sidebar-nav" aria-label="Điều hướng chính"><section><p className="nav-caption">Học tập</p>{renderNavigation(learningNavigation)}</section><section><p className="nav-caption">Sáng tạo</p>{renderNavigation(creativeNavigation)}</section></nav>
      <div className="sidebar-account">
        <button className="theme-toggle" onClick={toggleTheme}><span>{theme === "dark" ? <Sun aria-hidden="true" size={17} /> : <Moon aria-hidden="true" size={17} />}</span><span><strong>{theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}</strong><small>Đổi chế độ hiển thị</small></span></button>
        {user ? <div className="profile-card"><Link className="profile-main" href="/settings"><span className="avatar">{initials(displayName)}</span><span><strong>{displayName}</strong><small>{user.role === "teacher" ? "Tài khoản giáo viên" : "Tiến độ đang được lưu"}</small></span></Link><button className="logout-button" onClick={signOut} title="Đăng xuất" aria-label="Đăng xuất"><LogOut aria-hidden="true" size={16} /></button></div> : <Link className="profile-card guest-profile" href="/login"><span className="avatar">{initials(displayName)}</span><span><strong>{displayName}</strong><small>Đăng nhập để lưu</small></span><LogIn aria-hidden="true" size={16} /></Link>}
        <Link className={`settings-link ${pathname.startsWith("/settings") ? "is-active" : ""}`} href="/settings"><span><Settings aria-hidden="true" size={17} /></span>Cài đặt</Link>
      </div>
    </aside>
    <header className="mobile-header"><Link className="brand compact" href="/"><Image className="brand-logo" src="/Evolve-logo.png" alt="" width={34} height={34} unoptimized /><strong>EVOLVE</strong></Link><div className="mobile-header-actions"><button className="theme-icon-button" onClick={toggleTheme} aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}>{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>{user && <button className="mobile-logout-button" onClick={signOut} aria-label="Đăng xuất" title="Đăng xuất"><LogOut aria-hidden="true" size={18} /></button>}<Link className="avatar" href={user ? "/settings" : "/login"} aria-label={user ? "Mở cài đặt" : "Đăng nhập"}>{initials(displayName)}</Link></div></header>
    <main className="app-content">{children}</main>
    <nav className="mobile-nav" aria-label="Điều hướng điện thoại">{mobileNavigation.map((item) => { const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href); const Icon = item.icon; return <Link className={active ? "is-active" : ""} href={item.href} key={item.href}><span><Icon aria-hidden="true" size={20} strokeWidth={1.9} /></span><small>{item.mobileLabel}</small></Link>; })}</nav>
  </div>;
}
