"use client";

import { Mail, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { revokeOrganizationInvitation } from "@/lib/api/organizations";
import { portalErrorMessage } from "@/lib/api/errors";
import type { OrganizationInvitation, PageResponse } from "@/lib/api/types";
import { canRevokeInvitation, INVITATION_STATUS_META, invitationUiStatus } from "@/lib/portal/admin";
import { formatPortalDate } from "@/lib/portal/teacher";
import { AdminPagination } from "./AdminClasses";

export function InvitationList({ organizationId, invitations, onPage, onRevoked }: { organizationId: string; invitations: PageResponse<OrganizationInvitation>; onPage: (page: number) => void; onRevoked: () => void }) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [mutation, setMutation] = useState<{ id: string; state: "SUBMITTING" | "ERROR"; message: string } | null>(null);
  const lock = useRef(false);

  async function revoke(id: string) {
    if (lock.current) return;
    lock.current = true; setMutation({ id, state: "SUBMITTING", message: "" });
    try { await revokeOrganizationInvitation(organizationId, id); setConfirmId(null); onRevoked(); }
    catch (error) { setMutation({ id, state: "ERROR", message: portalErrorMessage(error) }); }
    finally { lock.current = false; }
  }

  if (invitations.content.length === 0) return <div className="teacher-inline-empty"><Mail size={21} /><div><strong>Chưa có lời mời</strong><p>Lời mời mới sẽ xuất hiện tại đây và không bao giờ hiển thị token.</p></div></div>;
  return <><div className="admin-invitation-list">{invitations.content.map((invitation) => {
    const status = invitationUiStatus(invitation);
    const meta = INVITATION_STATUS_META[status];
    return <article key={invitation.id}><div className="admin-invitation-main"><span><Mail size={17} /></span><div><strong>{invitation.email}</strong><small>{invitation.role} · gửi {formatPortalDate(invitation.createdAt.slice(0, 10))}</small></div></div><span className={`admin-invitation-status is-${meta.tone}`}><i aria-hidden="true">{meta.symbol}</i>{meta.label}</span><div className="admin-invitation-expiry"><small>Hết hạn</small><time dateTime={invitation.expiresAt}>{formatPortalDate(invitation.expiresAt.slice(0, 10))}</time></div><div className="admin-invitation-actions">{canRevokeInvitation(invitation) && confirmId !== invitation.id && <button type="button" onClick={() => setConfirmId(invitation.id)}>Thu hồi</button>}{confirmId === invitation.id && <span className="admin-inline-confirm"><button type="button" onClick={() => setConfirmId(null)} disabled={mutation?.state === "SUBMITTING"}>Hủy</button><button type="button" onClick={() => void revoke(invitation.id)} disabled={mutation?.state === "SUBMITTING"}>{mutation?.state === "SUBMITTING" ? "Đang thu hồi…" : "Xác nhận"}</button></span>}{mutation?.id === invitation.id && mutation.state === "ERROR" && <button className="admin-retry-action" type="button" onClick={() => void revoke(invitation.id)}><RotateCcw size={15} />{mutation.message}</button>}</div></article>;
  })}</div><AdminPagination page={invitations.page} totalPages={invitations.totalPages} onPage={onPage} label="Phân trang lời mời" /></>;
}
