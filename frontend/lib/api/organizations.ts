import { portalApi } from "./client";
import { PortalApiError } from "./errors";
import type {
  CreateInvitationInput,
  OrganizationAdminSummary,
  OrganizationDetail,
  OrganizationInvitation,
  PageResponse,
  UpdateOrganizationInput,
} from "./types";

function organizationPath(organizationId: string) {
  return `/api/v1/organizations/${encodeURIComponent(organizationId)}`;
}

export async function getOrganization(organizationId: string, signal?: AbortSignal) {
  const organization = await portalApi.request<OrganizationDetail>(organizationPath(organizationId), { signal });
  if (organization.id !== organizationId) throw new PortalApiError("ORGANIZATION_NOT_FOUND", 404);
  return organization;
}

export function getOrganizationAdminSummary(organizationId: string, signal?: AbortSignal) {
  return portalApi.request<OrganizationAdminSummary>(`${organizationPath(organizationId)}/admin/summary`, { signal });
}

export function updateOrganization(organizationId: string, input: UpdateOrganizationInput) {
  return portalApi.request<OrganizationDetail>(organizationPath(organizationId), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getOrganizationInvitations(
  organizationId: string,
  page = 0,
  size = 20,
  signal?: AbortSignal,
) {
  return portalApi.request<PageResponse<OrganizationInvitation>>(
    `${organizationPath(organizationId)}/invitations?page=${page}&size=${size}`,
    { signal },
  );
}

export function createOrganizationInvitation(organizationId: string, input: CreateInvitationInput) {
  return portalApi.request<OrganizationInvitation>(`${organizationPath(organizationId)}/invitations`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function revokeOrganizationInvitation(organizationId: string, invitationId: string) {
  return portalApi.request<void>(
    `${organizationPath(organizationId)}/invitations/${encodeURIComponent(invitationId)}`,
    { method: "DELETE" },
  );
}
