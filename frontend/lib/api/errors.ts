import type { ApiErrorPayload } from "./types";

export type PortalApiErrorCode =
  | "INVALID_CREDENTIALS"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "EMAIL_NOT_VERIFIED"
  | "PASSWORD_RESET_REQUIRED"
  | "VALIDATION_ERROR"
  | "API_TIMEOUT"
  | "API_UNAVAILABLE"
  | "INVALID_RESPONSE"
  | string;

export class PortalApiError extends Error {
  constructor(
    public readonly code: PortalApiErrorCode,
    public readonly status: number,
    public readonly fieldErrors: Record<string, string> = {},
  ) {
    super(code);
    this.name = "PortalApiError";
  }
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.status === "number" && typeof candidate.code === "string";
}

export function normalizeApiError(status: number, payload: unknown) {
  if (isApiErrorPayload(payload)) {
    return new PortalApiError(payload.code, status, payload.fieldErrors ?? {});
  }
  return new PortalApiError(status === 401 ? "UNAUTHORIZED" : status === 403 ? "FORBIDDEN" : "INVALID_RESPONSE", status);
}

export function portalErrorMessage(error: unknown) {
  if (!(error instanceof PortalApiError)) return "Không thể kết nối đến EVOLVE Center. Vui lòng thử lại.";
  switch (error.code) {
    case "INVALID_CREDENTIALS": return "Email hoặc mật khẩu chưa đúng.";
    case "PASSWORD_RESET_REQUIRED": return "Tài khoản này cần đặt lại mật khẩu trước khi đăng nhập.";
    case "EMAIL_NOT_VERIFIED": return "Bạn cần xác minh email trước khi tiếp tục.";
    case "API_TIMEOUT": return "Máy chủ phản hồi quá lâu. Vui lòng thử lại.";
    case "API_UNAVAILABLE": return "EVOLVE Center đang tạm thời không kết nối được.";
    case "VALIDATION_ERROR": return "Vui lòng kiểm tra lại thông tin đã nhập.";
    default: return "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
  }
}
