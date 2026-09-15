"use client";

import { Settings } from "lucide-react";
import { useCallback } from "react";
import { getOrganization } from "@/lib/api/organizations";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminPageFrame } from "./AdminPageFrame";
import { OrganizationSettingsForm } from "./OrganizationSettingsForm";

export function AdminSettings() {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => getOrganization(activeOrganizationId, signal), []);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);
  return <AdminPageFrame><header className="admin-page-heading"><div><p className="portal-eyebrow">ORGANIZATION SETTINGS</p><h1>Cài đặt trung tâm</h1><p>Chỉ cập nhật thông tin được backend hỗ trợ.</p></div><span className="teacher-heading-icon"><Settings size={22} /></span></header>{resource.status === "LOADING" && <TeacherDataState kind="LOADING" body="Đang tải cài đặt trung tâm." />}{resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}{resource.status === "SUCCESS" && <OrganizationSettingsForm key={`${session.organizationRevision}:${resource.data.id}`} organization={resource.data} />}</AdminPageFrame>;
}
