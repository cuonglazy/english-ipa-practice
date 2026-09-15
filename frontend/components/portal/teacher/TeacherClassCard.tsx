import Link from "next/link";
import { ArrowRight, CalendarCheck, UsersRound } from "lucide-react";
import type { ClassroomDetail } from "@/lib/api/types";
import { formatClassDateRange } from "@/lib/portal/teacher";

export function TeacherClassCard({ classroom }: { classroom: ClassroomDetail }) {
  const query = `classId=${encodeURIComponent(classroom.id)}`;
  return <article className="teacher-class-card">
    <div className="teacher-class-card-head">
      <span className={`teacher-status-badge is-${classroom.status.toLowerCase()}`}>{classroom.status === "ACTIVE" ? "Đang hoạt động" : "Đã lưu trữ"}</span>
      <code>{classroom.code}</code>
    </div>
    <div><h3>{classroom.name}</h3><p>{classroom.description || "Lớp học tại trung tâm EVOLVE."}</p></div>
    <dl className="teacher-class-facts">
      <div><dt><UsersRound size={16} />Học viên</dt><dd>{classroom.studentCount}</dd></div>
      <div><dt><CalendarCheck size={16} />Thời gian</dt><dd>{formatClassDateRange(classroom.startDate, classroom.endDate)}</dd></div>
    </dl>
    <div className="teacher-class-actions">
      <Link className="portal-button portal-button-quiet" href={`/portal/teacher/class?${query}`}>Mở lớp<ArrowRight size={16} /></Link>
      <Link className="portal-button portal-button-primary" href={`/portal/teacher/attendance?${query}`}>Điểm danh<CalendarCheck size={16} /></Link>
    </div>
  </article>;
}
