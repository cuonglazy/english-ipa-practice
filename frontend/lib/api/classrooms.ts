import { portalApi } from "./client";
import { PortalApiError } from "./errors";
import type {
  ClassMember,
  ClassRole,
  ClassroomDetail,
  ClassroomListItem,
  ClassroomStatus,
  CreateClassroomInput,
  PageResponse,
} from "./types";

const PAGE_SIZE = 100;

function scopedPath(organizationId: string, classId = "") {
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}/classes`;
  return classId ? `${base}/${encodeURIComponent(classId)}` : base;
}

async function collectPages<T>(load: (page: number) => Promise<PageResponse<T>>) {
  const first = await load(0);
  const content = [...first.content];
  for (let page = 1; page < first.totalPages; page += 1) {
    content.push(...(await load(page)).content);
  }
  return content;
}

export async function getAssignedTeacherClasses(organizationId: string, signal?: AbortSignal) {
  const classes = await collectPages<ClassroomListItem>((page) => portalApi.request(
    `${scopedPath(organizationId)}?page=${page}&size=${PAGE_SIZE}`,
    { signal },
  ));
  const scoped = classes.filter((classroom) => classroom.organizationId === organizationId);
  return Promise.all(scoped.map((classroom) => getClassroom(organizationId, classroom.id, signal)));
}

export async function getClassroomPageWithCounts(
  organizationId: string,
  page = 0,
  size = 12,
  status?: ClassroomStatus,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) query.set("status", status);
  const result = await portalApi.request<PageResponse<ClassroomListItem>>(
    `${scopedPath(organizationId)}?${query}`,
    { signal },
  );
  const content = await Promise.all(result.content.map((classroom) => (
    getClassroom(organizationId, classroom.id, signal)
  )));
  return { ...result, content } satisfies PageResponse<ClassroomDetail>;
}

export function createClassroom(organizationId: string, input: CreateClassroomInput) {
  return portalApi.request<ClassroomDetail>(scopedPath(organizationId), {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function archiveClassroom(organizationId: string, classId: string) {
  return portalApi.request<ClassroomDetail>(`${scopedPath(organizationId, classId)}/archive`, {
    method: "POST",
  });
}

export async function getClassroom(organizationId: string, classId: string, signal?: AbortSignal) {
  const classroom = await portalApi.request<ClassroomDetail>(scopedPath(organizationId, classId), { signal });
  if (classroom.organizationId !== organizationId || classroom.id !== classId) {
    throw new PortalApiError("CLASS_NOT_FOUND", 404);
  }
  return classroom;
}

export function getClassStudents(organizationId: string, classId: string, signal?: AbortSignal) {
  return collectPages<ClassMember>((page) => portalApi.request(
    `${scopedPath(organizationId, classId)}/members?page=${page}&size=${PAGE_SIZE}&role=STUDENT`,
    { signal },
  ));
}

export function getClassTeachers(organizationId: string, classId: string, signal?: AbortSignal) {
  return getClassMembers(organizationId, classId, "TEACHER", signal);
}

export function getClassMembers(
  organizationId: string,
  classId: string,
  role: ClassRole,
  signal?: AbortSignal,
) {
  return collectPages<ClassMember>((page) => portalApi.request(
    `${scopedPath(organizationId, classId)}/members?page=${page}&size=${PAGE_SIZE}&role=${role}`,
    { signal },
  ));
}

function addClassMember(organizationId: string, classId: string, userId: string, role: ClassRole) {
  const collection = role === "TEACHER" ? "teachers" : "students";
  return portalApi.request<ClassMember>(`${scopedPath(organizationId, classId)}/${collection}`, {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

function removeClassMember(organizationId: string, classId: string, userId: string, role: ClassRole) {
  const collection = role === "TEACHER" ? "teachers" : "students";
  return portalApi.request<void>(`${scopedPath(organizationId, classId)}/${collection}/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export function assignClassTeacher(organizationId: string, classId: string, userId: string) {
  return addClassMember(organizationId, classId, userId, "TEACHER");
}

export function enrollClassStudent(organizationId: string, classId: string, userId: string) {
  return addClassMember(organizationId, classId, userId, "STUDENT");
}

export function removeClassTeacher(organizationId: string, classId: string, userId: string) {
  return removeClassMember(organizationId, classId, userId, "TEACHER");
}

export function removeClassStudent(organizationId: string, classId: string, userId: string) {
  return removeClassMember(organizationId, classId, userId, "STUDENT");
}
