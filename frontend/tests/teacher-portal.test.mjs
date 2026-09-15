import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const cache = new Map();

function compiledUrl(path) {
  const url = typeof path === "string" ? new URL(path, root) : path;
  if (cache.has(url.href)) return cache.get(url.href);
  let code = ts.transpileModule(readFileSync(url, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  code = code.replace(
    /from "(\.\.?\/[^"\n]+)"/g,
    (_match, dependency) => `from "${compiledUrl(new URL(/\.[cm]?[jt]s$/.test(dependency) ? dependency : `${dependency}.ts`, url))}"`,
  );
  const result = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  cache.set(url.href, result);
  return result;
}

const {
  ATTENDANCE_MARK_OPTIONS,
  ATTENDANCE_STATUS_META,
  attendanceSummary,
  buildBulkAttendancePayload,
  createAttendanceDraft,
  isAttendanceEditable,
  markAllPresent,
  mergeAttendanceSessionPage,
} = await import(compiledUrl("lib/portal/attendance.ts"));
const { canCreateAttendance, canUseTeacherPortal, classroomBelongsToOrganization, isPortalUuid } = await import(
  compiledUrl("lib/portal/teacher.ts"),
);
const { roleDestination } = await import(compiledUrl("lib/portal/access.ts"));
const { PortalOrganizationScope } = await import(compiledUrl("lib/portal/organizationScope.ts"));

const roster = [
  { studentId: "student-a", displayName: "An", email: "an@example.com", status: null, note: null, markedAt: null, markedBy: null },
  { studentId: "student-b", displayName: "Binh", email: "binh@example.com", status: "LATE", note: "Traffic", markedAt: "2026-09-15T08:00:00Z", markedBy: null },
];

test("teacher access remains role-specific", () => {
  assert.equal(canUseTeacherPortal("TEACHER"), true);
  assert.equal(canUseTeacherPortal("OWNER"), false);
  assert.equal(canUseTeacherPortal("ADMIN"), false);
  assert.equal(canUseTeacherPortal("STUDENT"), false);
  assert.equal(roleDestination("TEACHER"), "/portal/teacher");
  assert.equal(roleDestination("OWNER"), "/portal/admin");
  assert.equal(roleDestination("ADMIN"), "/portal/admin");
});

test("class query and organization guards reject unsafe context", () => {
  const classroom = { organizationId: "center-a" };
  assert.equal(isPortalUuid("40f3d81e-1efe-4ca3-813c-d9be288e6c35"), true);
  assert.equal(isPortalUuid("class-1"), false);
  assert.equal(isPortalUuid(null), false);
  assert.equal(classroomBelongsToOrganization(classroom, "center-a"), true);
  assert.equal(classroomBelongsToOrganization(classroom, "center-b"), false);
  assert.equal(canCreateAttendance("ACTIVE"), true);
  assert.equal(canCreateAttendance("ARCHIVED"), false);
});

test("attendance statuses have one complete, non-color-only definition", () => {
  assert.deepEqual(Object.keys(ATTENDANCE_STATUS_META), ["UNMARKED", "PRESENT", "ABSENT", "LATE", "EXCUSED"]);
  assert.deepEqual([...ATTENDANCE_MARK_OPTIONS], ["PRESENT", "ABSENT", "LATE", "EXCUSED"]);
  for (const value of Object.values(ATTENDANCE_STATUS_META)) {
    assert.ok(value.label.length > 0);
    assert.ok(value.symbol.length > 0);
    assert.ok(value.tone.length > 0);
  }
});

test("attendance draft starts from the saved snapshot and quick action remains local", () => {
  const draft = createAttendanceDraft(roster);
  assert.deepEqual(draft, { "student-a": "UNMARKED", "student-b": "LATE" });
  const allPresent = markAllPresent(roster);
  assert.deepEqual(allPresent, { "student-a": "PRESENT", "student-b": "PRESENT" });
  assert.deepEqual(roster.map((student) => student.status), [null, "LATE"]);
});

test("bulk payload sends only valid changed snapshot students and preserves note", () => {
  const draft = { "student-a": "PRESENT", "student-b": "ABSENT", outsider: "PRESENT" };
  assert.deepEqual(buildBulkAttendancePayload(roster, draft), [
    { studentId: "student-a", status: "PRESENT", note: null },
    { studentId: "student-b", status: "ABSENT", note: "Traffic" },
  ]);
  assert.deepEqual(buildBulkAttendancePayload(roster, createAttendanceDraft(roster)), []);
});

test("bulk payload rejects duplicate snapshot identities", () => {
  assert.throws(
    () => buildBulkAttendancePayload([...roster, { ...roster[0] }], { "student-a": "PRESENT", "student-b": "LATE" }),
    /DUPLICATE_ATTENDANCE_ENTRY/,
  );
});

test("summary preserves UNMARKED and finalized sessions are read-only", () => {
  const values = attendanceSummary(roster, { "student-a": "UNMARKED", "student-b": "EXCUSED" });
  assert.deepEqual(values, { UNMARKED: 1, PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 1 });
  assert.equal(isAttendanceEditable("OPEN"), true);
  assert.equal(isAttendanceEditable("FINALIZED"), false);
});

test("successful attendance mutations update an existing visible session without crossing pages", () => {
  const session = (id, status, sessionDate, present = 0) => ({
    id,
    organizationId: "center-a",
    classroomId: "class-a",
    sessionDate,
    title: null,
    note: null,
    status,
    createdBy: { userId: "teacher-a", displayName: "Teacher" },
    present,
    absent: 0,
    late: 0,
    excused: 0,
    unmarked: 1,
    totalStudents: 1,
    createdAt: `${sessionDate}T08:00:00Z`,
    updatedAt: `${sessionDate}T08:00:00Z`,
  });
  const oldSession = session("session-a", "OPEN", "2026-09-14");
  const page = { content: [oldSession], page: 0, size: 12, totalElements: 1, totalPages: 1 };
  const finalized = { ...oldSession, status: "FINALIZED", present: 1, unmarked: 0 };
  const created = session("session-b", "OPEN", "2026-09-15");
  const merged = mergeAttendanceSessionPage(page, [finalized, created]);
  assert.deepEqual(merged.content.map((item) => item.id), ["session-a"]);
  assert.equal(merged.content[0].status, "FINALIZED");
  assert.equal(merged.content[0].present, 1);
  assert.equal(merged.totalElements, 1);
});

test("organization switch invalidates old teacher requests", () => {
  const scope = new PortalOrganizationScope();
  scope.switchTo("center-a");
  const oldRequest = scope.snapshot();
  const currentRequest = scope.switchTo("center-b");
  assert.equal(scope.isCurrent(oldRequest), false);
  assert.equal(scope.isCurrent(currentRequest), true);

  const hook = read("components/portal/teacher/useOrganizationResource.ts");
  assert.match(hook, /controller\.abort\(\)/);
  assert.match(hook, /stored\.scopeKey !== scopeKey/);
  assert.match(read("lib/api/client.ts"), /AbortSignal\.any/);
});

test("teacher pages use static query routes and centralized real API modules", () => {
  for (const route of [
    "app/portal/teacher/page.tsx",
    "app/portal/teacher/classes/page.tsx",
    "app/portal/teacher/class/page.tsx",
    "app/portal/teacher/attendance/page.tsx",
  ]) assert.doesNotThrow(() => read(route));
  assert.match(read("next.config.ts"), /output: "export"/);
  assert.equal(read("app/portal/teacher/class/page.tsx").includes("[classId]"), false);

  const teacherSources = [
    "TeacherOverview.tsx",
    "TeacherClassList.tsx",
    "TeacherClassDetail.tsx",
    "TeacherAttendance.tsx",
    "AttendanceWorkspace.tsx",
  ].map((name) => read(`components/portal/teacher/${name}`)).join("\n");
  assert.doesNotMatch(teacherSources, /\bfetch\s*\(|localStorage|sessionStorage|alert\s*\(|console\.log/);
  assert.match(read("lib/api/classrooms.ts"), /role=STUDENT/);
  assert.match(read("lib/api/classrooms.ts"), /classroom\.organizationId === organizationId/);
  assert.match(read("lib/api/attendance.ts"), /session\.organizationId !== organizationId/);
});

test("all teacher data views expose loading, empty, error, and success UI", () => {
  const sources = ["TeacherOverview.tsx", "TeacherClassList.tsx", "TeacherClassDetail.tsx", "TeacherAttendance.tsx"]
    .map((name) => read(`components/portal/teacher/${name}`)).join("\n");
  for (const status of ["LOADING", "SUCCESS", "EMPTY", "ERROR"]) assert.match(sources, new RegExp(`\\b${status}\\b`));
  assert.match(read("components/portal/teacher/ClassRoster.tsx"), /students\.length === 0/);
});

test("attendance workflow protects atomic save, finalize warning, archived classes, and teacher read-only policy", () => {
  const workspace = read("components/portal/teacher/AttendanceWorkspace.tsx");
  const create = read("components/portal/teacher/CreateAttendanceSessionForm.tsx");
  const rosterSource = read("components/portal/teacher/AttendanceRoster.tsx");
  assert.match(workspace, /saveLock\.current/);
  assert.equal((workspace.match(/saveAttendanceRecords\(/g) ?? []).length, 1);
  assert.match(workspace, /summary\.UNMARKED > 0/);
  assert.match(workspace, /không tự đổi thành vắng/u);
  assert.doesNotMatch(workspace, /reopen/i);
  assert.match(create, /canCreateAttendance\(classroom\.status\)/);
  assert.match(rosterSource, /aria-pressed/);
  assert.match(rosterSource, /disabled=\{disabled\}/);
});

test("responsive attendance foundation keeps mobile controls touch-friendly", () => {
  const css = read("app/portal/portal.css");
  assert.match(css, /\.attendance-segments button[^}]*min-height:\s*44px/s);
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(max-width: 620px\)/);
  assert.match(css, /@media \(min-width: 1700px\)/);
  assert.match(css, /\.attendance-page-grid[^}]*grid-template-columns:\s*1fr/s);
  assert.match(css, /\.attendance-segments[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s);
});
