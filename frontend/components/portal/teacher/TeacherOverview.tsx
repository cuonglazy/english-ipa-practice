"use client";

import Link from "next/link";
import { ArrowRight, BookOpenCheck, CalendarCheck, CircleAlert, UsersRound } from "lucide-react";
import { useCallback } from "react";
import { getAttendanceSessions } from "@/lib/api/attendance";
import { getAssignedTeacherClasses } from "@/lib/api/classrooms";
import type { ClassroomDetail } from "@/lib/api/types";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherClassCard } from "./TeacherClassCard";
import { TeacherDataState } from "./TeacherDataState";
import { TeacherPageFrame } from "./TeacherPageFrame";
import { useOrganizationResource } from "./useOrganizationResource";

type OverviewData = {
  classes: ClassroomDetail[];
  openSessionCounts: Record<string, number>;
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Chào buổi sáng";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

export function TeacherOverview() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback(async (activeOrganizationId: string, signal: AbortSignal): Promise<OverviewData> => {
    const classes = await getAssignedTeacherClasses(activeOrganizationId, signal);
    const openSessions = await Promise.all(classes.map(async (classroom) => {
      if (classroom.status !== "ACTIVE") return [classroom.id, 0] as const;
      const result = await getAttendanceSessions(activeOrganizationId, classroom.id, 0, 1, "OPEN", signal);
      return [classroom.id, result.totalElements] as const;
    }));
    return { classes, openSessionCounts: Object.fromEntries(openSessions) };
  }, []);
  const resource = useOrganizationResource(
    organizationId,
    session.organizationRevision,
    load,
  );

  return <TeacherPageFrame>
    <header className="teacher-page-heading">
      <div><p className="portal-eyebrow">TEACHER OVERVIEW</p><h1>{greeting()}, {session.user?.displayName}.</h1><p>{session.activeMembership?.organizationName} · Các lớp được phân công cho bạn</p></div>
      <Link className="portal-button portal-button-primary" href="/portal/teacher/attendance"><CalendarCheck size={17} />Điểm danh</Link>
    </header>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang lấy lớp học và buổi điểm danh của bạn." />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && resource.data.classes.length === 0 && <TeacherDataState kind="EMPTY" title="Bạn chưa được phân công lớp" body="Khi quản trị viên thêm bạn vào một lớp, lớp đó sẽ xuất hiện tại đây." />}
    {resource.status === "SUCCESS" && resource.data.classes.length > 0 && <TeacherOverviewContent data={resource.data} />}
  </TeacherPageFrame>;
}

function TeacherOverviewContent({ data }: { data: OverviewData }) {
  const studentSeats = data.classes.reduce((total, classroom) => total + classroom.studentCount, 0);
  const attentionClasses = data.classes.filter((classroom) => data.openSessionCounts[classroom.id] > 0);
  return <>
    <section className="teacher-metric-grid" aria-label="Tóm tắt lớp học">
      <article><span><BookOpenCheck size={19} /></span><div><strong>{data.classes.length}</strong><p>Lớp được phân công</p></div></article>
      <article><span><UsersRound size={19} /></span><div><strong>{studentSeats}</strong><p>Lượt học viên trong lớp</p></div></article>
      <article><span><CircleAlert size={19} /></span><div><strong>{attentionClasses.length}</strong><p>Lớp có buổi điểm danh mở</p></div></article>
    </section>
    {attentionClasses.length > 0 && <section className="teacher-attention-strip">
      <div><CircleAlert size={19} /><span><strong>Cần hoàn tất điểm danh</strong><small>{attentionClasses.map((item) => item.name).join(", ")}</small></span></div>
      <Link href={`/portal/teacher/attendance?classId=${encodeURIComponent(attentionClasses[0].id)}`}>Mở ngay<ArrowRight size={16} /></Link>
    </section>}
    <section className="teacher-section-heading"><div><p className="portal-eyebrow">MY CLASSES</p><h2>Lớp học của tôi</h2></div><Link href="/portal/teacher/classes">Xem tất cả<ArrowRight size={16} /></Link></section>
    <div className="teacher-class-grid">{data.classes.slice(0, 4).map((classroom) => <TeacherClassCard classroom={classroom} key={classroom.id} />)}</div>
  </>;
}
