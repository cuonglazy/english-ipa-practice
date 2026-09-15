"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpenCheck, Building2, CalendarCheck, ChevronDown, GraduationCap, LayoutDashboard, LogOut, Menu, Settings, UserRound, UsersRound, X, type LucideIcon } from "lucide-react";
import { usePortalSession } from "./PortalSessionProvider";

type PortalNavItem = { label: string; icon: LucideIcon; href?: string };

const teacherNavigation: PortalNavItem[] = [
  { label: "Overview", icon: LayoutDashboard, href: "/portal/teacher" },
  { label: "My Classes", icon: BookOpenCheck, href: "/portal/teacher/classes" },
  { label: "Attendance", icon: CalendarCheck, href: "/portal/teacher/attendance" },
];

const adminNavigation: PortalNavItem[] = [
  { label: "Overview", icon: LayoutDashboard, href: "/portal/admin" },
  { label: "Classes", icon: BookOpenCheck, href: "/portal/admin/classes" },
  { label: "Students", icon: GraduationCap, href: "/portal/admin/students" },
  { label: "Teachers", icon: UsersRound, href: "/portal/admin/teachers" },
  { label: "Invitations", icon: UserRound, href: "/portal/admin/invitations" },
  { label: "Settings", icon: Settings, href: "/portal/admin/settings" },
];

function navigationActive(pathname: string, href: string) {
  if (href === "/portal/teacher/classes") return pathname === href || pathname === "/portal/teacher/class";
  if (href === "/portal/admin/classes") return pathname === href || pathname === "/portal/admin/class";
  return pathname === href;
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase() || "E";
}

export function PortalShell({ area, children }: { area: "teacher" | "admin"; children: ReactNode }) {
  const session = usePortalSession();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const navigation = area === "teacher" ? teacherNavigation : adminNavigation;

  useEffect(() => {
    if (!drawerOpen) return;
    closeButton.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuButton.current?.focus();
      } else if (event.key === "Tab" && sidebar.current) {
        const focusable = [...sidebar.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  function closeDrawer() {
    setDrawerOpen(false);
    menuButton.current?.focus();
  }

  const home = area === "teacher" ? "/portal/teacher" : "/portal/admin";
  const organization = session.activeMembership;
  const displayName = session.user?.displayName ?? "EVOLVE Staff";

  return <div className="portal-workspace">
    <a className="portal-skip-link" href="#portal-content">Đến nội dung chính</a>
    {drawerOpen && <button className="portal-drawer-backdrop" type="button" onClick={closeDrawer} aria-label="Đóng menu" />}
    <aside ref={sidebar} className={`portal-sidebar ${drawerOpen ? "is-open" : ""}`} aria-label="Điều hướng Center Portal" aria-modal={drawerOpen || undefined} role={drawerOpen ? "dialog" : undefined}>
      <div className="portal-sidebar-head">
        <Link href={home} className="portal-brand"><Image src="/Evolve-logo.png" width={36} height={36} alt="" unoptimized /><span><strong>EVOLVE</strong><small>Center Portal</small></span></Link>
        <button ref={closeButton} className="portal-icon-button portal-drawer-close" type="button" onClick={closeDrawer} aria-label="Đóng menu"><X size={20} /></button>
      </div>
      <nav className="portal-navigation">
        <p>{area === "teacher" ? "TEACHING" : "ADMINISTRATION"}</p>
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = item.href ? navigationActive(pathname, item.href) : false;
          return item.href
            ? <Link href={item.href} onClick={() => setDrawerOpen(false)} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined} key={item.label}><Icon size={19} /><span>{item.label}</span></Link>
            : <span className="portal-nav-disabled" aria-disabled="true" title="Sẽ mở trong giai đoạn portal tiếp theo" key={item.label}><Icon size={19} /><span>{item.label}</span><small>soon</small></span>;
        })}
      </nav>
      <div className="portal-sidebar-footer">
        <Link href="/" className="portal-learner-link"><GraduationCap size={18} />Mở ứng dụng học</Link>
        <div className="portal-account-compact"><span>{initials(displayName)}</span><div><strong>{displayName}</strong><small>{organization?.role}</small></div></div>
      </div>
    </aside>
    <div className="portal-main-column">
      <header className="portal-topbar">
        <button ref={menuButton} className="portal-icon-button portal-menu-button" type="button" onClick={() => setDrawerOpen(true)} aria-label="Mở menu" aria-expanded={drawerOpen}><Menu size={21} /></button>
        <div className="portal-topbar-title"><small>EVOLVE CENTER</small><strong>{area === "teacher" ? "Teacher workspace" : "Administration"}</strong></div>
        <div className="portal-topbar-actions">
          {organization && (session.staffMemberships.length > 1
            ? <Link className="portal-organization-button" href="/portal/select-organization"><Building2 size={18} /><span><small>Trung tâm</small><strong>{organization.organizationName}</strong></span><ChevronDown size={16} /></Link>
            : <div className="portal-organization-button is-static"><Building2 size={18} /><span><small>Trung tâm</small><strong>{organization.organizationName}</strong></span></div>)}
          <button className="portal-account-button" type="button" onClick={() => void session.signOut()}><span>{initials(displayName)}</span><span><small>Tài khoản</small><strong>{displayName}</strong></span><LogOut size={17} /><i className="portal-sr-only">Đăng xuất</i></button>
        </div>
      </header>
      <main id="portal-content" className="portal-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
