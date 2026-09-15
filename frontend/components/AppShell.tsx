"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  Home,
  LogIn,
  LogOut,
  Languages,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { getCurrentUser, getGuestNickname, getSmartReviewItems, logout, type PublicUser } from "@/lib/storage";
import { applyTheme, getTheme, saveTheme, type ThemeMode } from "@/lib/theme";
import { QuickTranslate, type LookupOpenRequest } from "@/components/QuickTranslate";
import { SelectionLookup } from "@/components/SelectionLookup";
import { IconButton } from "@/components/ui/Primitives";

type NavigationItem = { href: string; label: string; mobileLabel: string; icon: LucideIcon; badge?: boolean };

const learningNavigation: NavigationItem[] = [
  { href: "/", label: "Home", mobileLabel: "Home", icon: Home },
  { href: "/learn", label: "Learn", mobileLabel: "Learn", icon: BookOpen },
  { href: "/review", label: "Review", mobileLabel: "Review", icon: RotateCcw, badge: true },
  { href: "/me", label: "Me", mobileLabel: "Me", icon: UserRound },
];
const mobileNavigation = learningNavigation;

// Presentation grouping only; learning routes and their persisted sessions are unchanged.
function navigationGroup(pathname: string) {
  if (pathname === "/") return "/";
  if (/^\/(review)(\/|$)/.test(pathname)) return "/review";
  if (/^\/(me|settings|analytics|leaderboard|login|register)(\/|$)/.test(pathname)) return "/me";
  return "/learn";
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi") || "E";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPortal = pathname === "/portal" || pathname.startsWith("/portal/");
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [guestName, setGuestName] = useState("");
  const [reviewCount, setReviewCount] = useState(0);
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [lookupRequest, setLookupRequest] = useState<LookupOpenRequest | null>(null);
  const lookupEnabled = pathname === "/" || /^\/(learn|practice|review|grammar|ipa|me)(\/|$)/.test(pathname);
  const openLookup = useCallback((text?: string) => setLookupRequest({ id: Date.now(), text }), []);
  const closeLookup = useCallback(() => setLookupRequest(null), []);

  useEffect(() => {
    if (isPortal) return;
    const frame = window.requestAnimationFrame(() => {
      const currentUser = getCurrentUser();
      setUser(currentUser);
      setGuestName(getGuestNickname());
      setReviewCount(currentUser ? getSmartReviewItems().length : 0);
      const currentTheme = getTheme(); setTheme(currentTheme); applyTheme(currentTheme);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isPortal, pathname]);

  if (isPortal) return <>{children}</>;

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
  const activeGroup = navigationGroup(pathname);
  const activeLabel = learningNavigation.find((item) => item.href === activeGroup)?.label ?? "Learn";

  function renderNavigation(items: NavigationItem[]) {
    return items.map((item) => {
      const active = item.href === activeGroup;
      const Icon = item.icon;
      return <Link className={`v3-nav-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined} href={item.href} key={item.href}><Icon aria-hidden="true" size={21} strokeWidth={1.8} /><span>{item.label}</span>{item.badge && reviewCount > 0 && <b className="v3-nav-badge" aria-label={`${reviewCount} nội dung cần ôn`}>{Math.min(reviewCount, 99)}</b>}</Link>;
    });
  }

  return <div className="app-shell v3-shell">
    <a className="v3-skip-link" href="#main-content">Đến nội dung chính</a>
    <aside className="v3-sidebar">
      <Link className="v3-brand" href="/" aria-label="EVOLVE home"><Image src="/Evolve-logo.png" alt="" width={36} height={36} priority unoptimized /><span><strong>EVOLVE</strong><small>English, every day.</small></span></Link>
      <nav className="v3-primary-nav" aria-label="Điều hướng chính">{renderNavigation(learningNavigation)}</nav>
      <div className="v3-sidebar-bottom">
        <Link className="v3-utility" href="/settings" title="Cài đặt"><Settings size={19} aria-hidden="true" /><span>Cài đặt</span></Link>
        <button type="button" className="v3-utility" onClick={toggleTheme} aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"} title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}>{theme === "dark" ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}<span>{theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}</span></button>
        <div className="v3-account"><Link href={user ? "/me" : "/login"} className="v3-account-main" aria-label={user ? `Hồ sơ ${displayName}` : "Đăng nhập"}><span className="v3-avatar">{initials(displayName)}</span><span><strong>{displayName}</strong><small>{user ? "Lưu trên thiết bị" : "Đăng nhập để lưu"}</small></span></Link>{user ? <IconButton className="v3-account-exit" onClick={signOut} label="Đăng xuất"><LogOut size={18} /></IconButton> : <LogIn className="v3-account-hint" size={17} aria-hidden="true" />}</div>
        {user && <button className="v3-rail-exit v3-utility" type="button" onClick={signOut} aria-label="Đăng xuất" title="Đăng xuất"><LogOut size={19} /><span>Đăng xuất</span></button>}
      </div>
    </aside>
    <div className="v3-workspace">
      <header className="v3-topbar">
        <Link className="v3-brand v3-mobile-brand" href="/" aria-label="EVOLVE home"><Image src="/Evolve-logo.png" alt="" width={30} height={30} unoptimized /><strong>EVOLVE</strong></Link>
        <div className="v3-breadcrumb"><span>Không gian học tập</span><span aria-hidden="true">/</span><strong>{activeLabel}</strong></div>
        <div className="v3-topbar-actions">
          {lookupEnabled && <button type="button" className="v3-lookup-launcher" onClick={() => openLookup()} aria-label="Mở tra từ và dịch nhanh" aria-haspopup="dialog"><Languages size={20} aria-hidden="true" /><span>Tra từ & dịch</span></button>}
          <IconButton className="v3-mobile-utility" onClick={toggleTheme} label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}>{theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}</IconButton>
          {user && <IconButton className="v3-mobile-utility" onClick={signOut} label="Đăng xuất"><LogOut size={19} /></IconButton>}
          <Link className="v3-avatar v3-topbar-avatar" href={user ? "/me" : "/login"} aria-label={user ? "Mở hồ sơ học tập" : "Đăng nhập"}>{initials(displayName)}</Link>
        </div>
      </header>
      <div className="v3-content" id="main-content" tabIndex={-1} data-lookup-content={lookupEnabled ? "true" : undefined}>{children}</div>
    </div>
    {lookupEnabled && !lookupRequest && <SelectionLookup key={pathname} onLookup={openLookup} />}
    <QuickTranslate request={lookupEnabled ? lookupRequest : null} ownerId={user?.id ?? "guest"} onClose={closeLookup} />
    <nav className="v3-bottom-nav" aria-label="Điều hướng điện thoại">{mobileNavigation.map((item) => { const active = item.href === activeGroup; const Icon = item.icon; return <Link className={active ? "is-active" : ""} aria-current={active ? "page" : undefined} href={item.href} key={item.href}><span><Icon aria-hidden="true" size={21} strokeWidth={1.8} />{item.badge && reviewCount > 0 && <b aria-label={`${reviewCount} nội dung cần ôn`}>{Math.min(reviewCount, 99)}</b>}</span><small>{item.mobileLabel}</small></Link>; })}</nav>
  </div>;
}
