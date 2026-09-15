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
    case "FORBIDDEN":
    case "INSUFFICIENT_ORGANIZATION_ROLE":
    case "NOT_ASSIGNED_TEACHER": return "Bạn không có quyền truy cập dữ liệu này trong trung tâm hiện tại.";
    case "CLASS_NOT_FOUND": return "Không tìm thấy lớp học này hoặc lớp không thuộc trung tâm hiện tại.";
    case "CLASS_ARCHIVED": return "Lớp đã lưu trữ nên không thể tạo buổi điểm danh mới.";
    case "ATTENDANCE_SESSION_NOT_FOUND": return "Không tìm thấy buổi điểm danh này.";
    case "ATTENDANCE_SESSION_ALREADY_EXISTS": return "Lớp này đã có một buổi điểm danh trong ngày đã chọn.";
    case "ATTENDANCE_SESSION_FINALIZED": return "Buổi điểm danh đã chốt và không thể chỉnh sửa.";
    case "STUDENT_NOT_IN_ATTENDANCE_SESSION": return "Danh sách điểm danh đã thay đổi. Vui lòng tải lại buổi học.";
    case "DUPLICATE_ATTENDANCE_ENTRY": return "Danh sách lưu có học viên bị trùng. Vui lòng tải lại.";
    case "INVALID_ATTENDANCE_STATUS": return "Có trạng thái điểm danh không hợp lệ.";
    case "ATTENDANCE_BULK_LIMIT_EXCEEDED": return "Buổi học có quá nhiều thay đổi để lưu trong một lần.";
    case "ORGANIZATION_NOT_FOUND": return "Không tìm thấy trung tâm này.";
    case "CLASS_CODE_EXISTS": return "Mã lớp đã được sử dụng trong trung tâm này.";
    case "INVALID_CLASS_DATES": return "Ngày bắt đầu không được sau ngày kết thúc.";
    case "CLASS_MEMBER_ALREADY_EXISTS": return "Thành viên này đã có trong lớp.";
    case "USER_NOT_ORGANIZATION_MEMBER": return "Không tìm thấy thành viên phù hợp trong trung tâm.";
    case "USER_NOT_ELIGIBLE_FOR_CLASS_ROLE": return "Vai trò của thành viên không phù hợp với thao tác này.";
    case "MEMBERSHIP_ALREADY_EXISTS": return "Email này đã là thành viên của trung tâm.";
    case "INVITATION_NOT_FOUND": return "Không tìm thấy lời mời này.";
    case "INVITATION_ALREADY_ACCEPTED": return "Lời mời đã được chấp nhận và không thể thu hồi.";
    case "INVITATION_EXPIRED": return "Lời mời đã hết hạn.";
    case "INVITATION_INVALID": return "Lời mời không còn hợp lệ.";
    case "LAST_OWNER_PROTECTED": return "Không thể thay đổi hoặc xóa chủ sở hữu cuối cùng.";
    case "CLASS_ASSIGNMENTS_EXIST": return "Hãy gỡ thành viên khỏi các lớp trước khi thay đổi vai trò.";
    case "ATTENDANCE_HISTORY_EXISTS": return "Không thể xóa thành viên vì cần giữ lịch sử điểm danh.";
    default: return "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
  }
}

export function portalFieldError(error: unknown, field: string) {
  return error instanceof PortalApiError ? error.fieldErrors[field] : undefined;
}
