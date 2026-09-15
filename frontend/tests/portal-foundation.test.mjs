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
  let code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  code = code.replace(/from "(\.\.?\/[^"\n]+)"/g, (_match, dependency) => `from "${compiledUrl(new URL(/\.[cm]?[jt]s$/.test(dependency) ? dependency : `${dependency}.ts`, url))}"`);
  const result = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  cache.set(url.href, result);
  return result;
}

const { PortalApiClient } = await import(compiledUrl("lib/api/client.ts"));
const { normalizeApiError, PortalApiError } = await import(compiledUrl("lib/api/errors.ts"));
const { resolvePortalAccess, roleDestination } = await import(compiledUrl("lib/portal/access.ts"));
const { PortalOrganizationScope } = await import(compiledUrl("lib/portal/organizationScope.ts"));

const user = { id: "user-1", email: "staff@example.com", displayName: "Staff", emailVerified: true };
const authResponse = { accessToken: "fresh-access", tokenType: "Bearer", expiresIn: 900, user };
const apiError = (status, code) => new Response(JSON.stringify({ status, code }), { status, headers: { "Content-Type": "application/json" } });

test("portal API normalizes structured, malformed, and network failures", async () => {
  assert.deepEqual({ code: normalizeApiError(401, { status: 401, code: "INVALID_CREDENTIALS" }).code }, { code: "INVALID_CREDENTIALS" });
  assert.equal(normalizeApiError(403, "html").code, "FORBIDDEN");
  const client = new PortalApiClient({ baseUrl: "https://api.example", fetcher: async () => { throw new TypeError("private network detail"); } });
  await assert.rejects(client.request("/api/v1/users/me", { authenticated: false }), (error) => error instanceof PortalApiError && error.code === "API_UNAVAILABLE" && !error.message.includes("private"));
});

test("portal API performs one shared browser refresh and retries concurrent requests once", async () => {
  let refreshCalls = 0;
  let protectedCalls = 0;
  const fetcher = async (url, init) => {
    if (url.endsWith("/auth/browser/refresh")) {
      refreshCalls += 1;
      await new Promise((resolve) => setImmediate(resolve));
      return Response.json(authResponse);
    }
    protectedCalls += 1;
    const authorization = new Headers(init.headers).get("Authorization");
    return authorization === "Bearer fresh-access" ? Response.json({ ok: true }) : apiError(401, "UNAUTHORIZED");
  };
  const client = new PortalApiClient({ baseUrl: "https://api.example", fetcher });
  const results = await Promise.all([client.request("/one"), client.request("/two")]);
  assert.deepEqual(results, [{ ok: true }, { ok: true }]);
  assert.equal(refreshCalls, 1);
  assert.equal(protectedCalls, 4);
});

test("portal API retries only once and failed refresh clears the runtime session", async () => {
  let protectedCalls = 0;
  let refreshCalls = 0;
  const retryClient = new PortalApiClient({
    baseUrl: "https://api.example",
    fetcher: async (url) => {
      if (url.endsWith("/auth/browser/refresh")) { refreshCalls += 1; return Response.json(authResponse); }
      protectedCalls += 1;
      return apiError(401, "UNAUTHORIZED");
    },
  });
  await assert.rejects(retryClient.request("/protected"), (error) => error instanceof PortalApiError && error.status === 401);
  assert.equal(refreshCalls, 1);
  assert.equal(protectedCalls, 2);

  let invalidations = 0;
  const failedClient = new PortalApiClient({
    baseUrl: "https://api.example",
    fetcher: async () => apiError(401, "REFRESH_TOKEN_INVALID"),
  });
  failedClient.setAccessToken("expired-access");
  failedClient.onUnauthorized(() => { invalidations += 1; });
  await assert.rejects(failedClient.request("/protected"));
  assert.equal(failedClient.hasAccessToken(), false);
  assert.equal(invalidations, 1);

  let networkInvalidations = 0;
  let networkCalls = 0;
  const networkFailedClient = new PortalApiClient({
    baseUrl: "https://api.example",
    fetcher: async (url) => {
      networkCalls += 1;
      if (url.endsWith("/auth/browser/refresh")) throw new TypeError("offline");
      return apiError(401, "UNAUTHORIZED");
    },
  });
  networkFailedClient.setAccessToken("expired-access");
  networkFailedClient.onUnauthorized(() => { networkInvalidations += 1; });
  await assert.rejects(networkFailedClient.request("/protected"), (error) => error instanceof PortalApiError && error.code === "API_UNAVAILABLE");
  assert.equal(networkFailedClient.hasAccessToken(), false);
  assert.equal(networkInvalidations, 1);
  assert.equal(networkCalls, 2);
});

test("role routing and organization resolution cover owner, admin, teacher, student, single and multiple memberships", () => {
  assert.equal(roleDestination("OWNER"), "/portal/admin");
  assert.equal(roleDestination("ADMIN"), "/portal/admin");
  assert.equal(roleDestination("TEACHER"), "/portal/teacher");
  const membership = (organizationId, role) => ({ organizationId, organizationName: `Center ${organizationId}`, role });
  const single = resolvePortalAccess([membership("one", "TEACHER")], null);
  assert.equal(single.activeMembership.organizationId, "one");
  assert.equal(single.destination, "/portal/teacher");
  const multiple = resolvePortalAccess([membership("one", "OWNER"), membership("two", "TEACHER")], null);
  assert.equal(multiple.requiresSelection, true);
  assert.equal(multiple.destination, "/portal/select-organization");
  assert.equal(resolvePortalAccess([membership("one", "OWNER"), membership("two", "TEACHER")], "one").destination, "/portal/admin");
  const student = resolvePortalAccess([membership("one", "STUDENT")], null);
  assert.equal(student.isStudentOnly, true);
  assert.equal(student.destination, "/portal/access-denied");
  assert.equal(resolvePortalAccess([], null).hasNoMemberships, true);
});

test("organization switches invalidate captured scope so stale requests cannot overwrite current context", () => {
  const scope = new PortalOrganizationScope();
  scope.switchTo("center-a");
  const oldRequest = scope.snapshot();
  const current = scope.switchTo("center-b");
  assert.equal(scope.isCurrent(oldRequest), false);
  assert.equal(scope.isCurrent(current), true);
  assert.equal(current.revision, oldRequest.revision + 1);
});

test("portal credentials are memory-only and portal routes remain static-export compatible", () => {
  const client = read("lib/api/client.ts");
  const auth = read("lib/api/auth.ts");
  assert.doesNotMatch(`${client}\n${auth}`, /localStorage|sessionStorage|indexedDB/);
  assert.match(client, /credentials: "include"/);
  assert.match(read("next.config.ts"), /output: "export"/);
  for (const route of ["portal", "portal/login", "portal/select-organization", "portal/teacher", "portal/admin", "portal/access-denied"]) {
    assert.doesNotThrow(() => read(`app/${route}/page.tsx`));
  }
  assert.doesNotMatch(read("components/AppShell.tsx"), /PortalSessionProvider/);
  assert.doesNotMatch(read("lib/storage.ts"), /evolve_refresh|portalApi|NEXT_PUBLIC_API_BASE_URL/);
});

test("portal shell declares mobile, tablet, wide-screen, accessibility, and overflow safeguards", () => {
  const css = read("app/portal/portal.css");
  const shell = read("components/portal/PortalShell.tsx");
  assert.match(css, /@media \(max-width: 620px\)/);
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(min-width: 1700px\)/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /env\(safe-area-inset-/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(shell, /event\.key === "Escape"/);
  assert.match(shell, /event\.key === "Tab"/);
  assert.match(shell, /menuButton\.current\?\.focus\(\)/);
});
