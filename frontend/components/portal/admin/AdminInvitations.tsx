"use client";

import { MailPlus } from "lucide-react";
import { useCallback, useState } from "react";
import { getOrganizationInvitations } from "@/lib/api/organizations";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminPageFrame } from "./AdminPageFrame";
import { InvitationForm } from "./InvitationForm";
import { InvitationList } from "./InvitationList";

export function AdminInvitations() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const [page, setPage] = useState(0);
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getOrganizationInvitations(activeOrganizationId, page, 20, signal)
  ), [page]);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);
  return <AdminPageFrame><header className="admin-page-heading"><div><p className="portal-eyebrow">INVITATIONS</p><h1>Lời mời vào trung tâm</h1><p>Mời đúng vai trò và theo dõi trạng thái mà không lộ token bảo mật.</p></div><span className="teacher-heading-icon"><MailPlus size={22} /></span></header><InvitationForm organizationId={organizationId} onCreated={() => { setPage(0); resource.reload(); }} /><section className="admin-section-heading"><div><p className="portal-eyebrow">INVITATION HISTORY</p><h2>Danh sách lời mời</h2></div>{resource.status === "SUCCESS" && <span>{resource.data.totalElements} lời mời</span>}</section>{resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải lời mời." />}{resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}{resource.status === "SUCCESS" && <InvitationList organizationId={organizationId} invitations={resource.data} onPage={setPage} onRevoked={resource.reload} />}</AdminPageFrame>;
}
