"use client";

import Link from "next/link";
import { ArrowLeft, CalendarCheck, Clock3, Hash, UsersRound } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { getAttendanceSessions, getClassAttendanceSummary } from "@/lib/api/attendance";
import { getClassroom, getClassStudents } from "@/lib/api/classrooms";
import { PortalApiError } from "@/lib/api/errors";
import type { AttendanceSessionListItem, ClassAttendanceSummary, ClassMember, ClassroomDetail } from "@/lib/api/types";
import { classroomBelongsToOrganization, formatClassDateRange, formatPortalDate, isPortalUuid } from "@/lib/portal/teacher";
import { usePortalSession } from "../PortalSessionProvider";
import { ClassRoster } from "./ClassRoster";
import { TeacherDataState } from "./TeacherDataState";
import { TeacherPageFrame } from "./TeacherPageFrame";
import { useOrganizationResource } from "./useOrganizationResource";

type ClassDetailData = {
  classroom: ClassroomDetail;
  students: ClassMember[];
  attendance: ClassAttendanceSummary;
  recentSessions: AttendanceSessionListItem[];
};

export function TeacherClassDetail() {
  const session = usePortalSession();
  const searchParams = useSearchParams();
  const classId = searchParams.get("classId");
  const validClassId = isPortalUuid(classId);
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback(async (activeOrganizationId: string, signal: AbortSignal): Promise<ClassDetailData> => {
    if (!isPortalUuid(classId)) throw new PortalApiError("CLASS_NOT_FOUND", 404);
    const [classroom, students, attendance, recent] = await Promise.all([
      getClassroom(activeOrganizationId, classId, signal),
      getClassStudents(activeOrganizationId, classId, signal),
      getClassAttendanceSummary(activeOrganizationId, classId, signal),
      getAttendanceSessions(activeOrganizationId, classId, 0, 5, undefined, signal),
    ]);
    if (!classroomBelongsToOrganization(classroom, activeOrganizationId)) throw new PortalApiError("CLASS_NOT_FOUND", 404);
    return { classroom, students, attendance, recentSessions: recent.content };
  }, [classId]);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load, validClassId);

  return <TeacherPageFrame>
    <Link className="teacher-back-link" href="/portal/teacher/classes"><ArrowLeft size={16} />My Classes</Link>
    {!validClassId && <TeacherDataState kind="ERROR" title="Đường dẫn lớp học không hợp lệ" body="Hãy mở lớp từ danh sách My Classes để tiếp tục." />}
    {validClassId && resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải lớp học, học viên và lịch sử điểm danh." />}
    {validClassId && resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {validClassId && resource.status === "SUCCESS" && <ClassDetailContent data={resource.data} />}
  </TeacherPageFrame>;
}

function ClassDetailContent({ data }: { data: ClassDetailData }) {
  const classroom = data.classroom;
  const query = `classId=${encodeURIComponent(classroom.id)}`;
  return <>
    <header className="teacher-class-detail-head">
      <div><span className={`teacher-status-badge is-${classroom.status.toLowerCase()}`}>{classroom.status === "ACTIVE" ? "Đang hoạt động" : "Đã lưu trữ"}</span><h1>{classroom.name}</h1><p>{classroom.description || "Lớp học tại trung tâm EVOLVE."}</p></div>
      <Link className="portal-button portal-button-primary" href={`/portal/teacher/attendance?${query}`}><CalendarCheck size={17} />Mở điểm danh</Link>
    </header>
    <section className="teacher-detail-facts" aria-label="Thông tin lớp học">
      <div><Hash size={18} /><span><small>Mã lớp</small><strong>{classroom.code}</strong></span></div>
      <div><UsersRound size={18} /><span><small>Học viên</small><strong>{classroom.studentCount}</strong></span></div>
      <div><Clock3 size={18} /><span><small>Thời gian</small><strong>{formatClassDateRange(classroom.startDate, classroom.endDate)}</strong></span></div>
    </section>
    <div className="teacher-detail-grid">
      <section className="teacher-panel teacher-roster-panel"><div className="teacher-panel-head"><div><p className="portal-eyebrow">CLASS ROSTER</p><h2>Học viên trong lớp</h2></div><span>{data.students.length} học viên</span></div><ClassRoster students={data.students} /></section>
      <aside className="teacher-detail-side">
        <section className="teacher-panel"><div className="teacher-panel-head"><div><p className="portal-eyebrow">ATTENDANCE</p><h2>Tổng quan</h2></div></div><dl className="teacher-attendance-overview"><div><dt>Buổi học</dt><dd>{data.attendance.sessionCount}</dd></div><div><dt>Có mặt</dt><dd>{data.attendance.presentCount}</dd></div><div><dt>Vắng / muộn</dt><dd>{data.attendance.absentCount + data.attendance.lateCount}</dd></div><div><dt>Chưa đánh dấu</dt><dd>{data.attendance.unmarkedCount}</dd></div></dl><Link className="teacher-text-link" href={`/portal/teacher/attendance?${query}`}>Mở lịch sử điểm danh</Link></section>
        <section className="teacher-panel"><div className="teacher-panel-head"><div><p className="portal-eyebrow">RECENT</p><h2>Buổi gần đây</h2></div></div>{data.recentSessions.length === 0 ? <p className="teacher-panel-empty">Chưa có buổi điểm danh.</p> : <ul className="teacher-recent-sessions">{data.recentSessions.map((item) => <li key={item.id}><span><strong>{item.title || "Buổi học"}</strong><time dateTime={item.sessionDate}>{formatPortalDate(item.sessionDate)}</time></span><b className={`teacher-status-badge is-${item.status.toLowerCase()}`}>{item.status === "OPEN" ? "Đang mở" : "Đã chốt"}</b></li>)}</ul>}</section>
      </aside>
    </div>
  </>;
}
