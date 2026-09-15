"use client";

import { BookOpenCheck } from "lucide-react";
import { useCallback, useState } from "react";
import { getClassroomPageWithCounts } from "@/lib/api/classrooms";
import type { ClassroomStatus } from "@/lib/api/types";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminClassCard } from "./AdminClassCard";
import { AdminPageFrame } from "./AdminPageFrame";
import { CreateClassForm } from "./CreateClassForm";

export function AdminClasses() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<ClassroomStatus | "ALL">("ALL");
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getClassroomPageWithCounts(activeOrganizationId, page, 12, status === "ALL" ? undefined : status, signal)
  ), [page, status]);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);
  const directoryTitle = status === "ACTIVE" ? "Lớp đang hoạt động" : status === "ARCHIVED" ? "Lớp đã lưu trữ" : "Tất cả lớp học";

  function selectStatus(nextStatus: ClassroomStatus | "ALL") {
    setPage(0);
    setStatus(nextStatus);
  }

  return <AdminPageFrame>
    <header className="admin-page-heading"><div><p className="portal-eyebrow">CLASSES</p><h1>Lớp học trong trung tâm</h1><p>Tạo lớp, theo dõi sĩ số và lưu trữ lớp đã kết thúc.</p></div><span className="teacher-heading-icon"><BookOpenCheck size={22} /></span></header>
    <CreateClassForm organizationId={organizationId} onCreated={() => { setPage(0); setStatus("ALL"); resource.reload(); }} />
    <section className="admin-section-heading"><div><p className="portal-eyebrow">CLASS DIRECTORY</p><h2>{directoryTitle}</h2></div><div className="admin-class-filter" role="group" aria-label="Lọc trạng thái lớp">{(["ALL", "ACTIVE", "ARCHIVED"] as const).map((value) => <button type="button" aria-pressed={status === value} onClick={() => selectStatus(value)} key={value}>{value === "ALL" ? "Tất cả" : value === "ACTIVE" ? "Hoạt động" : "Lưu trữ"}</button>)}{resource.status === "SUCCESS" && <span>{resource.data.totalElements} lớp</span>}</div></section>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải danh sách lớp." />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && resource.data.content.length === 0 && <TeacherDataState kind="EMPTY" title={`Không có ${directoryTitle.toLowerCase()}`} body={status === "ALL" ? "Tạo lớp đầu tiên bằng biểu mẫu phía trên." : "Chọn trạng thái khác hoặc tạo một lớp mới."} />}
    {resource.status === "SUCCESS" && resource.data.content.length > 0 && <><div className="admin-class-grid">{resource.data.content.map((classroom) => <AdminClassCard organizationId={organizationId} classroom={classroom} key={classroom.id} />)}</div><AdminPagination page={resource.data.page} totalPages={resource.data.totalPages} onPage={setPage} label="Phân trang lớp học" /></>}
  </AdminPageFrame>;
}

export function AdminPagination({ page, totalPages, onPage, label }: { page: number; totalPages: number; onPage: (page: number) => void; label: string }) {
  if (totalPages <= 1) return null;
  return <nav className="teacher-pagination admin-pagination" aria-label={label}><button type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>Trang trước</button><span>Trang {page + 1} / {totalPages}</span><button type="button" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>Trang sau</button></nav>;
}
