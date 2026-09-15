import type { OrganizationInvitation, OrganizationRole } from "../api/types";

export type InvitationUiStatus = "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";

export const INVITABLE_ORGANIZATION_ROLES = ["ADMIN", "TEACHER", "STUDENT"] as const;

export const INVITATION_STATUS_META = {
  PENDING: { label: "Đang chờ", symbol: "…", tone: "pending" },
  ACCEPTED: { label: "Đã chấp nhận", symbol: "✓", tone: "accepted" },
  REVOKED: { label: "Đã thu hồi", symbol: "×", tone: "revoked" },
  EXPIRED: { label: "Hết hạn", symbol: "!", tone: "expired" },
} as const satisfies Record<InvitationUiStatus, { label: string; symbol: string; tone: string }>;

export function canUseAdminPortal(role: OrganizationRole) {
  return role === "OWNER" || role === "ADMIN";
}

export function canInviteRole(role: OrganizationRole): role is Exclude<OrganizationRole, "OWNER"> {
  return INVITABLE_ORGANIZATION_ROLES.includes(role as Exclude<OrganizationRole, "OWNER">);
}

export function invitationUiStatus(invitation: OrganizationInvitation, now = Date.now()): InvitationUiStatus {
  if (invitation.acceptedAt) return "ACCEPTED";
  if (invitation.revokedAt) return "REVOKED";
  if (new Date(invitation.expiresAt).getTime() <= now) return "EXPIRED";
  return "PENDING";
}

export function canRevokeInvitation(invitation: OrganizationInvitation, now = Date.now()) {
  return invitationUiStatus(invitation, now) === "PENDING";
}

export function validClassDateRange(startDate: string, endDate: string) {
  return !startDate || !endDate || startDate <= endDate;
}
