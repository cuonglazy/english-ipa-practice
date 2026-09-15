import { portalApi } from "./client";
import { PortalApiError } from "./errors";
import type { ClassMember, ClassroomDetail, ClassroomListItem, PageResponse } from "./types";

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
