"use client";

import Link from "next/link";
import { BookOpenCheck, GraduationCap, MailPlus, ShieldCheck, UserRoundPlus, UsersRound } from "lucide-react";
import { useCallback } from "react";
import { getOrganizationAdminSummary } from "@/lib/api/organizations";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminPageFrame } from "./AdminPageFrame";

export function AdminOverview() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getOrganizationAdminSummary(activeOrganizationId, signal)
  ), []);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);

  return <AdminPageFrame>
    <header className="admin-page-heading">
      <div><p className="portal-eyebrow">CENTER OVERVIEW</p><h1>Xin chào, {session.user?.displayName}.</h1><p>{session.activeMembership?.organizationName} · Dữ liệu vận hành hiện tại</p></div>
      <Link className="portal-button portal-button-primary" href="/portal/admin/classes#new-class"><BookOpenCheck size={17} />Tạo lớp</Link>
    </header>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tổng hợp dữ liệu trung tâm." />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && <>
      <section className="admin-metric-grid" aria-label="Tóm tắt trung tâm">
        <AdminMetric icon={BookOpenCheck} value={resource.data.classes} label="Lớp học" />
        <AdminMetric icon={GraduationCap} value={resource.data.students} label="Học viên" />
        <AdminMetric icon={UsersRound} value={resource.data.teachers} label="Giáo viên" />
        <AdminMetric icon={ShieldCheck} value={resource.data.admins} label="Owner & Admin" />
        <AdminMetric icon={UserRoundPlus} value={resource.data.activeMembers} label="Thành viên" />
      </section>
      {resource.data.classes === 0 && <section className="admin-overview-empty"><BookOpenCheck size={20} /><div><strong>Trung tâm chưa có lớp học</strong><p>Tạo lớp đầu tiên để bắt đầu phân công giáo viên và ghi danh học viên.</p></div><Link className="portal-button portal-button-quiet" href="/portal/admin/classes#new-class">Tạo lớp</Link></section>}
      <section className="admin-quick-actions"><div><p className="portal-eyebrow">QUICK ACTIONS</p><h2>Điều hành trung tâm</h2></div><nav aria-label="Tác vụ quản trị nhanh">
        <Link href="/portal/admin/classes#new-class"><BookOpenCheck size={18} /><span><strong>Tạo lớp</strong><small>Mở một lớp học mới</small></span></Link>
        <Link href="/portal/admin/invitations#new-invitation"><MailPlus size={18} /><span><strong>Mời thành viên</strong><small>Admin, giáo viên hoặc học viên</small></span></Link>
        <Link href="/portal/admin/students"><GraduationCap size={18} /><span><strong>Học viên</strong><small>Tìm trong danh bạ trung tâm</small></span></Link>
        <Link href="/portal/admin/teachers"><UsersRound size={18} /><span><strong>Giáo viên</strong><small>Xem đội ngũ giảng dạy</small></span></Link>
      </nav></section>
    </>}
  </AdminPageFrame>;
}

function AdminMetric({ icon: Icon, value, label }: { icon: typeof BookOpenCheck; value: number; label: string }) {
  return <article><span><Icon size={19} /></span><div><strong>{value}</strong><p>{label}</p></div></article>;
}
