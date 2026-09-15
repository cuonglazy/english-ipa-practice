"use client";

import Link from "next/link";
import { Archive, ArrowLeft, CalendarCheck, Hash, UsersRound } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { getAttendanceSessionPageWithCounts, getClassAttendanceSummary } from "@/lib/api/attendance";
import { archiveClassroom, getClassroom, getClassStudents, getClassTeachers } from "@/lib/api/classrooms";
import { portalErrorMessage, PortalApiError } from "@/lib/api/errors";
import type { AttendanceSessionDetail, ClassAttendanceSummary, ClassMember, ClassroomDetail, PageResponse } from "@/lib/api/types";
import { formatClassDateRange, formatPortalDate, isPortalUuid } from "@/lib/portal/teacher";
import { usePortalSession } from "../PortalSessionProvider";
import { AttendanceSummary } from "../teacher/AttendanceSummary";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminPageFrame } from "./AdminPageFrame";
import { ClassMemberManager } from "./ClassMemberManager";

type AdminClassData = {
  classroom: ClassroomDetail;
  teachers: ClassMember[];
  students: ClassMember[];
  attendance: ClassAttendanceSummary;
  sessions: PageResponse<AttendanceSessionDetail>;
};

export function AdminClassDetail() {
  const session = usePortalSession();
  const searchParams = useSearchParams();
  const classId = searchParams.get("classId");
  const validClassId = isPortalUuid(classId);
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback(async (activeOrganizationId: string, signal: AbortSignal): Promise<AdminClassData> => {
    if (!isPortalUuid(classId)) throw new PortalApiError("CLASS_NOT_FOUND", 404);
    const [classroom, teachers, students, attendance, sessions] = await Promise.all([
      getClassroom(activeOrganizationId, classId, signal),
      getClassTeachers(activeOrganizationId, classId, signal),
      getClassStudents(activeOrganizationId, classId, signal),
      getClassAttendanceSummary(activeOrganizationId, classId, signal),
      getAttendanceSessionPageWithCounts(activeOrganizationId, classId, 0, 8, signal),
    ]);
    return { classroom, teachers, students, attendance, sessions };
  }, [classId]);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load, validClassId);
  return <AdminPageFrame><Link className="teacher-back-link" href="/portal/admin/classes"><ArrowLeft size={16} />Classes</Link>{!validClassId && <TeacherDataState kind="ERROR" title="Đường dẫn lớp không hợp lệ" body="Hãy mở lớp từ danh sách Classes." />}{validClassId && resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải lớp, thành viên và điểm danh." />}{validClassId && resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}{validClassId && resource.status === "SUCCESS" && <AdminClassContent key={`${session.organizationRevision}:${classId}`} organizationId={organizationId} organizationRevision={session.organizationRevision} initial={resource.data} />}</AdminPageFrame>;
}

function AdminClassContent({ organizationId, organizationRevision, initial }: { organizationId: string; organizationRevision: number; initial: AdminClassData }) {
  const [classroom, setClassroom] = useState(initial.classroom);
  const [teachers, setTeachers] = useState(initial.teachers);
  const [students, setStudents] = useState(initial.students);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiveState, setArchiveState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [archiveMessage, setArchiveMessage] = useState("");
  const archiveLock = useRef(false);

  async function archive() {
    if (archiveLock.current || classroom.status === "ARCHIVED") return;
    archiveLock.current = true; setArchiveState("SUBMITTING"); setArchiveMessage("");
    try { const updated = await archiveClassroom(organizationId, classroom.id); setClassroom(updated); setConfirmArchive(false); setArchiveState("SUCCESS"); setArchiveMessage("Đã lưu trữ lớp. Thành viên và lịch sử vẫn được giữ nguyên."); }
    catch (error) { setArchiveState("ERROR"); setArchiveMessage(portalErrorMessage(error)); }
    finally { archiveLock.current = false; }
  }

  function addMember(role: "TEACHER" | "STUDENT", member: ClassMember) {
    if (role === "TEACHER") { setTeachers((current) => [...current, member]); setClassroom((current) => ({ ...current, teacherCount: current.teacherCount + 1 })); }
    else { setStudents((current) => [...current, member]); setClassroom((current) => ({ ...current, studentCount: current.studentCount + 1 })); }
  }
  function removeMember(role: "TEACHER" | "STUDENT", userId: string) {
    if (role === "TEACHER") { setTeachers((current) => current.filter((member) => member.userId !== userId)); setClassroom((current) => ({ ...current, teacherCount: Math.max(0, current.teacherCount - 1) })); }
    else { setStudents((current) => current.filter((member) => member.userId !== userId)); setClassroom((current) => ({ ...current, studentCount: Math.max(0, current.studentCount - 1) })); }
  }

  return <><header className="admin-class-detail-head"><div><span className={`teacher-status-badge is-${classroom.status.toLowerCase()}`}>{classroom.status === "ACTIVE" ? "Đang hoạt động" : "Đã lưu trữ"}</span><h1>{classroom.name}</h1><p>{classroom.description || "Chưa có mô tả lớp học."}</p></div><div className="admin-detail-actions"><a className="portal-button portal-button-primary" href="#admin-attendance-history"><CalendarCheck size={17} />Lịch sử điểm danh</a>{classroom.status === "ACTIVE" && !confirmArchive && <button className="portal-button portal-button-quiet" type="button" onClick={() => setConfirmArchive(true)}><Archive size={17} />Lưu trữ lớp</button>}{confirmArchive && <span className="admin-inline-confirm"><button type="button" onClick={() => setConfirmArchive(false)} disabled={archiveState === "SUBMITTING"}>Hủy</button><button type="button" onClick={() => void archive()} disabled={archiveState === "SUBMITTING"}>{archiveState === "SUBMITTING" ? "Đang lưu…" : "Xác nhận"}</button></span>}</div></header>{archiveMessage && <p className={`admin-mutation-message admin-detail-message is-${archiveState.toLowerCase()}`} role={archiveState === "ERROR" ? "alert" : "status"}>{archiveMessage}</p>}<section className="teacher-detail-facts" aria-label="Thông tin lớp"><div><Hash size={18} /><span><small>Mã lớp</small><strong>{classroom.code}</strong></span></div><div><UsersRound size={18} /><span><small>Thành viên</small><strong>{classroom.teacherCount} giáo viên · {classroom.studentCount} học viên</strong></span></div><div><CalendarCheck size={18} /><span><small>Thời gian</small><strong>{formatClassDateRange(classroom.startDate, classroom.endDate)}</strong></span></div></section><div className="admin-class-detail-grid"><ClassMemberManager organizationId={organizationId} organizationRevision={organizationRevision} classId={classroom.id} classroomStatus={classroom.status} role="TEACHER" members={teachers} onAdded={(member) => addMember("TEACHER", member)} onRemoved={(userId) => removeMember("TEACHER", userId)} /><ClassMemberManager organizationId={organizationId} organizationRevision={organizationRevision} classId={classroom.id} classroomStatus={classroom.status} role="STUDENT" members={students} onAdded={(member) => addMember("STUDENT", member)} onRemoved={(userId) => removeMember("STUDENT", userId)} /></div><section id="admin-attendance-history" className="admin-attendance-panel"><div className="admin-panel-heading"><div><p className="portal-eyebrow">ATTENDANCE</p><h2>Lịch sử điểm danh gần đây</h2><p>Dữ liệu tổng hợp từ snapshot các buổi học.</p></div><dl><div><dt>Buổi học</dt><dd>{initial.attendance.sessionCount}</dd></div><div><dt>Chưa đánh dấu</dt><dd>{initial.attendance.unmarkedCount}</dd></div></dl></div>{initial.sessions.content.length === 0 ? <div className="teacher-inline-empty"><CalendarCheck size={20} /><div><strong>Chưa có buổi điểm danh</strong><p>Lịch sử sẽ xuất hiện sau khi một buổi học được tạo.</p></div></div> : <div className="admin-attendance-list">{initial.sessions.content.map((item) => <article key={item.id}><div><time dateTime={item.sessionDate}>{formatPortalDate(item.sessionDate)}</time><strong>{item.title || "Buổi học"}</strong></div><span className={`teacher-status-badge is-${item.status.toLowerCase()}`}>{item.status === "OPEN" ? "Đang mở" : "Đã chốt"}</span><AttendanceSummary compact values={{ PRESENT: item.present, ABSENT: item.absent, LATE: item.late, EXCUSED: item.excused, UNMARKED: item.unmarked }} /></article>)}</div>}</section></>;
}
