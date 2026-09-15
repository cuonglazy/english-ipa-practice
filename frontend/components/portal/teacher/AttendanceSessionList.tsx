import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import type { AttendanceSessionDetail, PageResponse } from "@/lib/api/types";
import { formatPortalDate } from "@/lib/portal/teacher";
import { AttendanceSummary } from "./AttendanceSummary";

export function AttendanceSessionList({
  organizationClassId,
  sessions,
  selectedSessionId,
  onPage,
}: {
  organizationClassId: string;
  sessions: PageResponse<AttendanceSessionDetail>;
  selectedSessionId: string | null;
  onPage: (page: number) => void;
}) {
  if (sessions.content.length === 0) return <div className="teacher-inline-empty"><CalendarDays size={21} /><div><strong>Chưa có buổi điểm danh</strong><p>Tạo buổi đầu tiên để lưu snapshot học viên của lớp.</p></div></div>;
  return <>
    <div className="attendance-session-list">
      {sessions.content.map((item) => <article className={item.id === selectedSessionId ? "is-selected" : ""} key={item.id}>
        <div className="attendance-session-title"><div><time dateTime={item.sessionDate}>{formatPortalDate(item.sessionDate)}</time><h3>{item.title || "Buổi học"}</h3></div><span className={`teacher-status-badge is-${item.status.toLowerCase()}`}>{item.status === "OPEN" ? "Đang mở" : "Đã chốt"}</span></div>
        <AttendanceSummary compact values={{ PRESENT: item.present, ABSENT: item.absent, LATE: item.late, EXCUSED: item.excused, UNMARKED: item.unmarked }} />
        <Link href={`/portal/teacher/attendance?classId=${encodeURIComponent(organizationClassId)}&sessionId=${encodeURIComponent(item.id)}`}>Mở buổi điểm danh<ArrowRight size={16} /></Link>
      </article>)}
    </div>
    {sessions.totalPages > 1 && <nav className="teacher-pagination" aria-label="Phân trang buổi điểm danh"><button type="button" disabled={sessions.page === 0} onClick={() => onPage(sessions.page - 1)}>Trang trước</button><span>Trang {sessions.page + 1} / {sessions.totalPages}</span><button type="button" disabled={sessions.page + 1 >= sessions.totalPages} onClick={() => onPage(sessions.page + 1)}>Trang sau</button></nav>}
  </>;
}
