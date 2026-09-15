import { isBrowserAuthResponse, portalApi } from "./client";
import { PortalApiError } from "./errors";
import type { BrowserAuthResponse, LoginCredentials } from "./types";

export async function browserLogin(credentials: LoginCredentials) {
  const response = await portalApi.request<BrowserAuthResponse>("/api/v1/auth/browser/login", {
    method: "POST",
    body: JSON.stringify(credentials),
    authenticated: false,
    retryAuthentication: false,
  });
  if (!isBrowserAuthResponse(response)) throw new PortalApiError("INVALID_RESPONSE", 502);
  portalApi.setAccessToken(response.accessToken);
  return response;
}

export function browserRefresh() {
  return portalApi.refreshSession();
}

export async function browserLogout() {
  try {
    await portalApi.request<void>("/api/v1/auth/browser/logout", {
      method: "POST",
      authenticated: false,
      retryAuthentication: false,
    });
  } finally {
    portalApi.clearAccessToken();
  }
}
