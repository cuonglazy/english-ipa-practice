import { portalApi } from "./client";
import type { CurrentPortalUser } from "./types";

export function getCurrentPortalUser(signal?: AbortSignal) {
  return portalApi.request<CurrentPortalUser>("/api/v1/users/me", { signal });
}
