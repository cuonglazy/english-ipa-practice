import { portalApi } from "./client";
import { PortalApiError } from "./errors";
import type {
  AttendanceRosterItem,
  AttendanceSessionDetail,
  AttendanceSessionListItem,
  AttendanceSessionStatus,
  BulkAttendanceEntry,
  BulkAttendanceResponse,
  ClassAttendanceSummary,
  CreateAttendanceSessionInput,
  PageResponse,
} from "./types";

const PAGE_SIZE = 100;

function attendancePath(organizationId: string, classId: string) {
  return `/api/v1/organizations/${encodeURIComponent(organizationId)}/classes/${encodeURIComponent(classId)}/attendance`;
}

export function getAttendanceSessions(
  organizationId: string,
  classId: string,
  page = 0,
  size = 20,
  status?: AttendanceSessionStatus,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) query.set("status", status);
  return portalApi.request<PageResponse<AttendanceSessionListItem>>(
    `${attendancePath(organizationId, classId)}/sessions?${query}`,
    { signal },
  );
}

export async function getAttendanceSession(
  organizationId: string,
  classId: string,
  sessionId: string,
  signal?: AbortSignal,
) {
  const session = await portalApi.request<AttendanceSessionDetail>(
    `${attendancePath(organizationId, classId)}/sessions/${encodeURIComponent(sessionId)}`,
    { signal },
  );
  if (session.organizationId !== organizationId || session.classroomId !== classId || session.id !== sessionId) {
    throw new PortalApiError("ATTENDANCE_SESSION_NOT_FOUND", 404);
  }
  return session;
}

export async function getAttendanceSessionPageWithCounts(
  organizationId: string,
  classId: string,
  page: number,
  size: number,
  signal?: AbortSignal,
) {
  const result = await getAttendanceSessions(organizationId, classId, page, size, undefined, signal);
  const content = await Promise.all(result.content.map((session) => (
    getAttendanceSession(organizationId, classId, session.id, signal)
  )));
  return { ...result, content } satisfies PageResponse<AttendanceSessionDetail>;
}

export async function getAttendanceRoster(
  organizationId: string,
  classId: string,
  sessionId: string,
  signal?: AbortSignal,
) {
  const base = `${attendancePath(organizationId, classId)}/sessions/${encodeURIComponent(sessionId)}/roster`;
  const first = await portalApi.request<PageResponse<AttendanceRosterItem>>(
    `${base}?page=0&size=${PAGE_SIZE}`,
    { signal },
  );
  const content = [...first.content];
  for (let page = 1; page < first.totalPages; page += 1) {
    content.push(...(await portalApi.request<PageResponse<AttendanceRosterItem>>(
      `${base}?page=${page}&size=${PAGE_SIZE}`,
      { signal },
    )).content);
  }
  return content;
}

export function getClassAttendanceSummary(organizationId: string, classId: string, signal?: AbortSignal) {
  return portalApi.request<ClassAttendanceSummary>(`${attendancePath(organizationId, classId)}/summary`, { signal });
}

export function createAttendanceSession(
  organizationId: string,
  classId: string,
  input: CreateAttendanceSessionInput,
) {
  return portalApi.request<AttendanceSessionDetail>(`${attendancePath(organizationId, classId)}/sessions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function saveAttendanceRecords(
  organizationId: string,
  classId: string,
  sessionId: string,
  records: BulkAttendanceEntry[],
) {
  return portalApi.request<BulkAttendanceResponse>(
    `${attendancePath(organizationId, classId)}/sessions/${encodeURIComponent(sessionId)}/records`,
    { method: "PUT", body: JSON.stringify({ records }) },
  );
}

export function finalizeAttendanceSession(organizationId: string, classId: string, sessionId: string) {
  return portalApi.request<AttendanceSessionDetail>(
    `${attendancePath(organizationId, classId)}/sessions/${encodeURIComponent(sessionId)}/finalize`,
    { method: "POST" },
  );
}
