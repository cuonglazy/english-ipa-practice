import type { ClassroomDetail, ClassroomStatus, OrganizationRole } from "../api/types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isPortalUuid(value: string | null): value is string {
  return value !== null && UUID_PATTERN.test(value);
}

export function canUseTeacherPortal(role: OrganizationRole) {
  return role === "TEACHER";
}

export function classroomBelongsToOrganization(classroom: ClassroomDetail, organizationId: string) {
  return classroom.organizationId === organizationId;
}

export function canCreateAttendance(status: ClassroomStatus) {
  return status === "ACTIVE";
}

export function formatClassDateRange(startDate: string | null, endDate: string | null) {
  if (!startDate && !endDate) return "Chưa đặt thời gian";
  if (startDate && endDate) return `${formatPortalDate(startDate)} – ${formatPortalDate(endDate)}`;
  return startDate ? `Từ ${formatPortalDate(startDate)}` : `Đến ${formatPortalDate(endDate as string)}`;
}

export function formatPortalDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}
