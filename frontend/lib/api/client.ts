import { normalizeApiError, PortalApiError } from "./errors";
import type { BrowserAuthResponse } from "./types";

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_BASE_URL = "http://localhost:8080";

type RequestOptions = Omit<RequestInit, "credentials"> & {
  authenticated?: boolean;
  retryAuthentication?: boolean;
};

type ApiClientOptions = {
  baseUrl?: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

function safeBaseUrl(value: string | undefined) {
  return (value?.trim() || DEFAULT_BASE_URL).replace(/\/$/, "");
}

async function readPayload(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try { return JSON.parse(text) as unknown; } catch { return undefined; }
}

export function isBrowserAuthResponse(value: unknown): value is BrowserAuthResponse {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return typeof data.accessToken === "string"
    && data.accessToken.length > 0
    && data.tokenType === "Bearer"
    && typeof data.expiresIn === "number"
    && typeof data.user === "object"
    && data.user !== null
    && typeof (data.user as Record<string, unknown>).id === "string"
    && typeof (data.user as Record<string, unknown>).email === "string"
    && typeof (data.user as Record<string, unknown>).displayName === "string"
    && typeof (data.user as Record<string, unknown>).emailVerified === "boolean";
}

export class PortalApiClient {
  private accessToken: string | null = null;
  private refreshInFlight: Promise<BrowserAuthResponse> | null = null;
  private unauthorizedHandler: (() => void) | null = null;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = safeBaseUrl(options.baseUrl ?? process.env.NEXT_PUBLIC_API_BASE_URL);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetcher = options.fetcher ?? fetch;
  }

  setAccessToken(value: string | null) { this.accessToken = value; }
  hasAccessToken() { return this.accessToken !== null; }
  clearAccessToken() { this.accessToken = null; }
  onUnauthorized(handler: (() => void) | null) { this.unauthorizedHandler = handler; }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const authenticated = options.authenticated !== false;
    try {
      return await this.execute<T>(path, options);
    } catch (error) {
      if (!(error instanceof PortalApiError)
        || error.status !== 401
        || !authenticated
        || options.retryAuthentication === false) throw error;
      try {
        await this.refreshWithLock();
      } catch (refreshError) {
        this.invalidateSession();
        throw refreshError;
      }
      try {
        return await this.execute<T>(path, { ...options, retryAuthentication: false });
      } catch (retryError) {
        if (retryError instanceof PortalApiError && retryError.status === 401) this.invalidateSession();
        throw retryError;
      }
    }
  }

  async refreshSession(): Promise<BrowserAuthResponse> {
    return this.refreshWithLock();
  }

  private refreshWithLock() {
    if (!this.refreshInFlight) {
      const operation = this.execute<BrowserAuthResponse>("/api/v1/auth/browser/refresh", {
        method: "POST",
        authenticated: false,
        retryAuthentication: false,
      }).then((response) => {
        if (!isBrowserAuthResponse(response)) throw new PortalApiError("INVALID_RESPONSE", 502);
        this.setAccessToken(response.accessToken);
        return response;
      });
      this.refreshInFlight = operation
        .catch((error: unknown) => {
          this.clearAccessToken();
          throw error;
        })
        .finally(() => { this.refreshInFlight = null; });
    }
    return this.refreshInFlight;
  }

  private invalidateSession() {
    this.clearAccessToken();
    this.unauthorizedHandler?.();
  }

  private async execute<T>(path: string, options: RequestOptions): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([controller.signal, options.signal])
      : controller.signal;
    const headers = new Headers(options.headers);
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    if (options.authenticated !== false && this.accessToken) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }
    const requestInit = { ...options };
    delete requestInit.authenticated;
    delete requestInit.retryAuthentication;
    try {
      const response = await this.fetcher(`${this.baseUrl}${path}`, {
        ...requestInit,
        headers,
        credentials: "include",
        signal,
      });
      const payload = await readPayload(response);
      if (!response.ok) throw normalizeApiError(response.status, payload);
      return payload as T;
    } catch (error) {
      if (error instanceof PortalApiError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new PortalApiError("API_TIMEOUT", 0);
      }
      throw new PortalApiError("API_UNAVAILABLE", 0);
    } finally {
      clearTimeout(timer);
    }
  }
}

export const portalApi = new PortalApiClient();
