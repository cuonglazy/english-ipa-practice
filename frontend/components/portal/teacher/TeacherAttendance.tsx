"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { getAttendanceSessionPageWithCounts } from "@/lib/api/attendance";
import { getAssignedTeacherClasses, getClassroom } from "@/lib/api/classrooms";
import type { AttendanceSessionDetail, ClassroomDetail, PageResponse } from "@/lib/api/types";
import { mergeAttendanceSessionPage } from "@/lib/portal/attendance";
import { formatClassDateRange, isPortalUuid } from "@/lib/portal/teacher";
import { usePortalSession } from "../PortalSessionProvider";
import { AttendanceSessionList } from "./AttendanceSessionList";
import { AttendanceWorkspace } from "./AttendanceWorkspace";
import { CreateAttendanceSessionForm } from "./CreateAttendanceSessionForm";
import { TeacherDataState } from "./TeacherDataState";
import { TeacherPageFrame } from "./TeacherPageFrame";
import { useOrganizationResource } from "./useOrganizationResource";

type AttendancePageData = {
  classroom: ClassroomDetail;
  sessions: PageResponse<AttendanceSessionDetail>;
};

type SessionOverlays = {
  scopeKey: string;
  items: Record<string, AttendanceSessionDetail>;
};

export function TeacherAttendance() {
  const session = usePortalSession();
  const searchParams = useSearchParams();
  const router = useRouter();
  const classId = searchParams.get("classId");
  const selectedSessionId = searchParams.get("sessionId");
  const organizationId = session.activeMembership?.organizationId ?? "";
  const [page, setPage] = useState(0);
  const scopeKey = `${organizationId}:${session.organizationRevision}:${classId ?? "chooser"}`;
  const [sessionOverlays, setSessionOverlays] = useState<SessionOverlays>({ scopeKey: "", items: {} });
  const loadClasses = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getAssignedTeacherClasses(activeOrganizationId, signal)
  ), []);
  const classes = useOrganizationResource(
    organizationId,
    session.organizationRevision,
    loadClasses,
    classId === null,
  );
  const loadAttendance = useCallback(async (activeOrganizationId: string, signal: AbortSignal): Promise<AttendancePageData> => {
    if (!isPortalUuid(classId)) throw new Error("INVALID_CLASS_ID");
    const [classroom, attendanceSessions] = await Promise.all([
      getClassroom(activeOrganizationId, classId, signal),
      getAttendanceSessionPageWithCounts(activeOrganizationId, classId, page, 12, signal),
    ]);
    return { classroom, sessions: attendanceSessions };
  }, [classId, page]);
  const attendance = useOrganizationResource(
    organizationId,
    session.organizationRevision,
    loadAttendance,
    isPortalUuid(classId),
  );

  const visibleSessions = attendance.status === "SUCCESS"
    ? mergeAttendanceSessionPage(
      attendance.data.sessions,
      sessionOverlays.scopeKey === scopeKey ? Object.values(sessionOverlays.items) : [],
    )
    : null;

  function recordSession(updated: AttendanceSessionDetail) {
    setSessionOverlays((current) => ({
      scopeKey,
      items: {
        ...(current.scopeKey === scopeKey ? current.items : {}),
        [updated.id]: updated,
      },
    }));
  }

  function openCreated(created: AttendanceSessionDetail) {
    setPage(0);
    attendance.reload();
    router.replace(`/portal/teacher/attendance?classId=${encodeURIComponent(created.classroomId)}&sessionId=${encodeURIComponent(created.id)}`);
  }

  return <TeacherPageFrame>
    {classId === null && <AttendanceClassChooser resource={classes} organizationName={session.activeMembership?.organizationName ?? "trung tâm hiện tại"} />}
    {classId !== null && !isPortalUuid(classId) && <><Link className="teacher-back-link" href="/portal/teacher/attendance"><ArrowLeft size={16} />Chọn lớp khác</Link><TeacherDataState kind="ERROR" title="Đường dẫn điểm danh không hợp lệ" body="Hãy chọn một lớp từ danh sách điểm danh." /></>}
    {isPortalUuid(classId) && <>
      <Link className="teacher-back-link" href="/portal/teacher/attendance"><ArrowLeft size={16} />Chọn lớp khác</Link>
      {attendance.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải lớp và lịch sử điểm danh." />}
      {attendance.status === "ERROR" && <TeacherDataState kind="ERROR" error={attendance.error} onRetry={attendance.reload} />}
      {attendance.status === "SUCCESS" && <>
        <header className="teacher-page-heading attendance-page-heading"><div><p className="portal-eyebrow">ATTENDANCE</p><h1>{attendance.data.classroom.name}</h1><p>{attendance.data.classroom.code} · {formatClassDateRange(attendance.data.classroom.startDate, attendance.data.classroom.endDate)}</p></div><span className={`teacher-status-badge is-${attendance.data.classroom.status.toLowerCase()}`}>{attendance.data.classroom.status === "ACTIVE" ? "Đang hoạt động" : "Đã lưu trữ"}</span></header>
        <div className="attendance-page-grid">
          <div className="attendance-session-column">
            <CreateAttendanceSessionForm organizationId={organizationId} classroom={attendance.data.classroom} onCreated={openCreated} />
            <section className="teacher-panel"><div className="teacher-panel-head"><div><p className="portal-eyebrow">SESSION HISTORY</p><h2>Các buổi điểm danh</h2></div><span>{visibleSessions?.totalElements ?? 0} buổi</span></div>{visibleSessions && <AttendanceSessionList organizationClassId={classId} sessions={visibleSessions} selectedSessionId={isPortalUuid(selectedSessionId) ? selectedSessionId : null} onPage={setPage} />}</section>
          </div>
          <div className="attendance-workspace-column">
            {selectedSessionId === null && <TeacherDataState kind="EMPTY" title="Chọn một buổi điểm danh" body="Mở một buổi trong lịch sử hoặc tạo buổi mới để bắt đầu đánh dấu." />}
            {selectedSessionId !== null && !isPortalUuid(selectedSessionId) && <TeacherDataState kind="ERROR" title="Buổi điểm danh không hợp lệ" body="Hãy chọn lại một buổi từ danh sách." />}
            {isPortalUuid(selectedSessionId) && <AttendanceWorkspace organizationId={organizationId} organizationRevision={session.organizationRevision} classId={classId} sessionId={selectedSessionId} onSessionUpdated={recordSession} />}
          </div>
        </div>
      </>}
    </>}
  </TeacherPageFrame>;
}

function AttendanceClassChooser({
  resource,
  organizationName,
}: {
  resource: ReturnType<typeof useOrganizationResource<ClassroomDetail[]>>;
  organizationName: string;
}) {
  return <>
    <header className="teacher-page-heading"><div><p className="portal-eyebrow">ATTENDANCE</p><h1>Chọn lớp để điểm danh</h1><p>Chỉ các lớp được phân công cho bạn tại {organizationName}.</p></div><span className="teacher-heading-icon"><CalendarCheck size={22} /></span></header>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải lớp học của bạn." />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && resource.data.length === 0 && <TeacherDataState kind="EMPTY" title="Chưa có lớp để điểm danh" body="Bạn cần được phân công vào một lớp trước." />}
    {resource.status === "SUCCESS" && resource.data.length > 0 && <div className="attendance-class-list">{resource.data.map((classroom) => <Link href={`/portal/teacher/attendance?classId=${encodeURIComponent(classroom.id)}`} key={classroom.id}><span><strong>{classroom.name}</strong><small>{classroom.code} · {classroom.studentCount} học viên</small></span><span className={`teacher-status-badge is-${classroom.status.toLowerCase()}`}>{classroom.status === "ACTIVE" ? "Hoạt động" : "Lưu trữ"}</span><ArrowRight size={18} /></Link>)}</div>}
  </>;
}
