import type { OrganizationRole, PortalMembership } from "../api/types";

export const STAFF_ROLES = ["OWNER", "ADMIN", "TEACHER"] as const satisfies readonly OrganizationRole[];
export type StaffRole = typeof STAFF_ROLES[number];
export type PortalDestination = "/portal/admin" | "/portal/teacher" | "/portal/select-organization" | "/portal/access-denied";

export function isStaffMembership(membership: PortalMembership): membership is PortalMembership & { role: StaffRole } {
  return STAFF_ROLES.includes(membership.role as StaffRole);
}

export function staffMemberships(memberships: PortalMembership[]) {
  return memberships.filter(isStaffMembership);
}

export function roleDestination(role: StaffRole): "/portal/admin" | "/portal/teacher" {
  return role === "TEACHER" ? "/portal/teacher" : "/portal/admin";
}

export function resolvePortalAccess(memberships: PortalMembership[], activeOrganizationId: string | null) {
  const staff = staffMemberships(memberships);
  const active = activeOrganizationId
    ? staff.find((membership) => membership.organizationId === activeOrganizationId) ?? null
    : staff.length === 1 ? staff[0] : null;
  const destination: PortalDestination = active
    ? roleDestination(active.role)
    : staff.length > 1 ? "/portal/select-organization" : "/portal/access-denied";
  return {
    staffMemberships: staff,
    activeMembership: active,
    destination,
    requiresSelection: staff.length > 1 && !active,
    hasNoMemberships: memberships.length === 0,
    isStudentOnly: memberships.length > 0 && staff.length === 0,
  };
}
