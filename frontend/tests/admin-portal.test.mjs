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
  INVITABLE_ORGANIZATION_ROLES,
  INVITATION_STATUS_META,
  canInviteRole,
  canRevokeInvitation,
  canUseAdminPortal,
  invitationUiStatus,
  validClassDateRange,
} = await import(compiledUrl("lib/portal/admin.ts"));

function invitation(overrides = {}) {
  return {
    id: "invite-1",
    organizationId: "organization-1",
    email: "teacher@example.com",
    role: "TEACHER",
    expiresAt: "2026-09-20T00:00:00Z",
    acceptedAt: null,
    revokedAt: null,
    invitedByUserId: "owner-1",
    createdAt: "2026-09-15T00:00:00Z",
    ...overrides,
  };
}

test("admin portal access is limited to OWNER and ADMIN", () => {
  assert.equal(canUseAdminPortal("OWNER"), true);
  assert.equal(canUseAdminPortal("ADMIN"), true);
  assert.equal(canUseAdminPortal("TEACHER"), false);
  assert.equal(canUseAdminPortal("STUDENT"), false);
});

test("invitation roles never grant OWNER", () => {
  assert.deepEqual([...INVITABLE_ORGANIZATION_ROLES], ["ADMIN", "TEACHER", "STUDENT"]);
  assert.equal(canInviteRole("OWNER"), false);
  assert.equal(canInviteRole("ADMIN"), true);
  assert.equal(canInviteRole("TEACHER"), true);
  assert.equal(canInviteRole("STUDENT"), true);
});

test("invitation state is deterministic and only pending invitations are revocable", () => {
  const now = Date.parse("2026-09-15T12:00:00Z");
  assert.equal(invitationUiStatus(invitation(), now), "PENDING");
  assert.equal(invitationUiStatus(invitation({ acceptedAt: "2026-09-15T10:00:00Z" }), now), "ACCEPTED");
  assert.equal(invitationUiStatus(invitation({ revokedAt: "2026-09-15T10:00:00Z" }), now), "REVOKED");
  assert.equal(invitationUiStatus(invitation({ expiresAt: "2026-09-14T00:00:00Z" }), now), "EXPIRED");
  assert.equal(canRevokeInvitation(invitation(), now), true);
  assert.equal(canRevokeInvitation(invitation({ revokedAt: "2026-09-15T10:00:00Z" }), now), false);
  for (const meta of Object.values(INVITATION_STATUS_META)) {
    assert.ok(meta.label.length > 0);
    assert.ok(meta.symbol.length > 0);
    assert.ok(meta.tone.length > 0);
  }
});

test("class date validation preserves the backend date contract", () => {
  assert.equal(validClassDateRange("", ""), true);
  assert.equal(validClassDateRange("2026-09-15", ""), true);
  assert.equal(validClassDateRange("2026-09-15", "2026-09-15"), true);
  assert.equal(validClassDateRange("2026-09-15", "2026-09-16"), true);
  assert.equal(validClassDateRange("2026-09-16", "2026-09-15"), false);
});

test("admin pages are static-export-safe and every navigation item is live", () => {
  const routes = [
    "app/portal/admin/page.tsx",
    "app/portal/admin/classes/page.tsx",
    "app/portal/admin/class/page.tsx",
    "app/portal/admin/students/page.tsx",
    "app/portal/admin/teachers/page.tsx",
    "app/portal/admin/invitations/page.tsx",
    "app/portal/admin/settings/page.tsx",
  ];
  for (const route of routes) assert.doesNotThrow(() => read(route));
  assert.match(read("next.config.ts"), /output: "export"/);
  assert.doesNotMatch(read("app/portal/admin/class/page.tsx"), /\[classId\]/);
  assert.match(read("app/portal/admin/class/page.tsx"), /Suspense/);
  const shell = read("components/portal/PortalShell.tsx");
  for (const path of ["classes", "students", "teachers", "invitations", "settings"]) {
    assert.match(shell, new RegExp(`/portal/admin/${path}`));
  }
});

test("admin surfaces use centralized real APIs without browser mocks", () => {
  const componentNames = [
    "AdminOverview.tsx",
    "AdminClasses.tsx",
    "AdminClassCard.tsx",
    "AdminClassDetail.tsx",
    "ClassMemberManager.tsx",
    "AdminDirectory.tsx",
    "AdminInvitations.tsx",
    "InvitationForm.tsx",
    "InvitationList.tsx",
    "AdminSettings.tsx",
    "OrganizationSettingsForm.tsx",
  ];
  const sources = componentNames.map((name) => read(`components/portal/admin/${name}`)).join("\n");
  assert.doesNotMatch(sources, /\bfetch\s*\(|localStorage|sessionStorage|alert\s*\(|console\.log/);
  assert.match(read("lib/api/organizations.ts"), /\/admin\/summary/);
  assert.match(read("lib/api/directories.ts"), /URLSearchParams/);
  assert.match(read("lib/api/classrooms.ts"), /role=\$\{role\}/);
});

test("overview renders real summary values and a useful zero-class state", () => {
  const overview = read("components/portal/admin/AdminOverview.tsx");
  for (const status of ["LOADING", "ERROR", "SUCCESS"]) assert.match(overview, new RegExp(`\\b${status}\\b`));
  for (const field of ["classes", "students", "teachers", "admins", "activeMembers"]) {
    assert.match(overview, new RegExp(`resource\\.data\\.${field}`));
  }
  assert.match(overview, /resource\.data\.classes === 0/);
  assert.match(overview, /activeMembership\?\.organizationName/);
});

test("class management keeps real create, archive, assignment and attendance flows", () => {
  const create = read("components/portal/admin/CreateClassForm.tsx");
  const card = read("components/portal/admin/AdminClassCard.tsx");
  const detail = read("components/portal/admin/AdminClassDetail.tsx");
  const members = read("components/portal/admin/ClassMemberManager.tsx");
  assert.match(create, /createClassroom/);
  assert.match(create, /inFlight\.current/);
  assert.match(read("components/portal/admin/AdminClasses.tsx"), /aria-pressed=\{status === value\}/);
  assert.match(read("components/portal/admin/AdminClasses.tsx"), /status === "ALL" \? undefined : status/);
  assert.match(card, /archiveClassroom/);
  assert.match(card, /admin-inline-confirm/);
  assert.match(detail, /getClassAttendanceSummary/);
  assert.match(detail, /getAttendanceSessionPageWithCounts/);
  assert.match(members, /assignClassTeacher/);
  assert.match(members, /enrollClassStudent/);
  assert.match(members, /removeClassTeacher/);
  assert.match(members, /removeClassStudent/);
  assert.match(members, /classroomStatus === "ACTIVE"/);
});

test("directories, invitations and settings cover required operational states", () => {
  const directory = read("components/portal/admin/AdminDirectory.tsx");
  const invitations = read("components/portal/admin/AdminInvitations.tsx") + read("components/portal/admin/InvitationList.tsx");
  const settingsPage = read("components/portal/admin/AdminSettings.tsx");
  const settings = read("components/portal/admin/OrganizationSettingsForm.tsx");
  for (const status of ["LOADING", "ERROR", "SUCCESS"]) assert.match(directory, new RegExp(`\\b${status}\\b`));
  assert.match(directory, /content\.length === 0/);
  assert.match(directory, /setPage\(0\)/);
  assert.match(invitations, /content\.length === 0/);
  assert.match(invitations, /revokeOrganizationInvitation/);
  for (const status of ["LOADING", "ERROR", "SUCCESS"]) assert.match(settingsPage, new RegExp(`\\b${status}\\b`));
  assert.match(settings, /name: name\.trim\(\)/);
  assert.match(settings, /timezone: timezone\.trim\(\)/);
  assert.match(settings, /countryCode: countryCode\.trim\(\)\.toUpperCase\(\)/);
  assert.doesNotMatch(settings, /updateOrganization[\s\S]*slug:/);
  assert.doesNotMatch(read("lib/api/types.ts").match(/export type OrganizationInvitation = \{[\s\S]*?\n\};/)?.[0] ?? "", /\btoken\b/i);
  assert.match(read("lib/api/errors.ts"), /CLASS_CODE_EXISTS/);
});

test("organization switching invalidates old admin requests", () => {
  const resource = read("components/portal/teacher/useOrganizationResource.ts");
  assert.match(resource, /controller\.abort\(\)/);
  assert.match(resource, /organizationRevision/);
  assert.match(resource, /scopeKey = `\$\{organizationId\}:\$\{organizationRevision\}`/);
  assert.match(resource, /stored\.scopeKey !== scopeKey/);
});

test("admin responsive foundation keeps controls touch-friendly", () => {
  const css = read("app/portal/portal.css");
  assert.match(css, /\.admin-class-grid[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s);
  assert.match(css, /\.admin-form-grid input[^}]*min-height:\s*44px/s);
  assert.match(css, /@media \(max-width: 620px\)[\s\S]*\.admin-class-detail-grid[^}]*grid-template-columns:\s*1fr/);
  assert.match(css, /@media \(max-width: 620px\)[\s\S]*\.admin-directory-head[^}]*display:\s*none/);
  assert.match(css, /@media \(max-width: 360px\)[\s\S]*\.admin-member-picker[^}]*grid-template-columns:\s*1fr/);
  assert.match(css, /@media \(min-width: 1700px\)[\s\S]*\.admin-class-grid[^}]*repeat\(3/);
});
