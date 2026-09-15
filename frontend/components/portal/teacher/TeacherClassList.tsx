"use client";

import { BookOpenCheck } from "lucide-react";
import { useCallback } from "react";
import { getAssignedTeacherClasses } from "@/lib/api/classrooms";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherClassCard } from "./TeacherClassCard";
import { TeacherDataState } from "./TeacherDataState";
import { TeacherPageFrame } from "./TeacherPageFrame";
import { useOrganizationResource } from "./useOrganizationResource";

export function TeacherClassList() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getAssignedTeacherClasses(activeOrganizationId, signal)
  ), []);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);

  return <TeacherPageFrame>
    <header className="teacher-page-heading">
      <div><p className="portal-eyebrow">MY CLASSES</p><h1>Các lớp bạn đang giảng dạy</h1><p>Chỉ hiển thị lớp bạn được phân công tại {session.activeMembership?.organizationName}.</p></div>
      <span className="teacher-heading-icon"><BookOpenCheck size={22} /></span>
    </header>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải danh sách lớp được phân công." />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && resource.data.length === 0 && <TeacherDataState kind="EMPTY" title="Chưa có lớp học" body="Bạn chưa được phân công vào lớp nào trong trung tâm này." />}
    {resource.status === "SUCCESS" && resource.data.length > 0 && <div className="teacher-class-grid teacher-class-grid-full">{resource.data.map((classroom) => <TeacherClassCard classroom={classroom} key={classroom.id} />)}</div>}
  </TeacherPageFrame>;
}
