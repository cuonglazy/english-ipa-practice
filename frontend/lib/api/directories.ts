import { portalApi } from "./client";
import type { DirectoryMember, PageResponse } from "./types";

export type DirectoryKind = "students" | "teachers";

export function getOrganizationDirectory(
  organizationId: string,
  kind: DirectoryKind,
  page = 0,
  size = 20,
  query = "",
  signal?: AbortSignal,
) {
  const search = new URLSearchParams({ page: String(page), size: String(size) });
  if (query.trim()) search.set("query", query.trim());
  return portalApi.request<PageResponse<DirectoryMember>>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/${kind}?${search}`,
    { signal },
  );
}
