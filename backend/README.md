# EVOLVE Platform Backend

EVOLVE's backend is a Java 21, Spring Boot 4.1 modular monolith backed by PostgreSQL, JPA, and Flyway. It currently provides the platform foundation, authentication hardening, organization/center administration, classroom/student-management APIs, and attendance management.

IPA remains a learner-facing pronunciation feature in the frontend. It is not the identity or architecture of this backend, and no pronunciation-assessment backend is implemented yet.

## Architecture

The root package is `com.evolve.platform`:

- `auth`: registration, login, verification/reset tokens, JWTs, and refresh-token families
- `security`: stateless HTTP security, exact-origin CORS, and JSON security errors
- `organization`: organizations, memberships, invitations, roles, and tenant authorization
- `user`: global identity and current-user membership discovery
- `classroom`: classroom lifecycle, assignments, enrollment, rosters, directories, and tenant authorization
- `attendance`: session lifecycle, historical roster snapshots, marking, history, and database-aggregated summaries
- `common`: shared persistence, pagination, and API error primitives

Controllers return DTOs, never persistence entities. Hibernate uses `ddl-auto=validate`; Flyway exclusively owns schema changes.

## Authentication lifecycle

1. `POST /api/v1/auth/register` creates an unverified global user. It does not create an organization or sign the user in.
2. The user may log in before verification. Auth responses and `GET /api/v1/users/me` expose `emailVerified`.
3. `POST /api/v1/auth/email-verification/request` always returns the same accepted response whether an account exists or not. Confirmation uses a cryptographically random, single-use, expiring token.
4. A verified user may create an organization and becomes its `OWNER` transactionally.
5. Password-reset requests are also enumeration-safe. A successful confirmation applies the existing password policy and revokes every refresh token belonging to the user.
6. A legacy user whose password hash is `!PASSWORD_RESET_REQUIRED!` receives the safe `PASSWORD_RESET_REQUIRED` API error and must complete password recovery.

Raw email-verification, password-reset, invitation, and refresh tokens are returned or delivered only at their intended boundary and are stored only as SHA-256 hashes. Passwords are stored only as BCrypt hashes. Request/response diagnostic strings redact secrets.

`EmailDeliveryService` isolates delivery from the domain flow. The `local` and `test` profiles use an in-memory adapter intended for development and automated tests; it never logs raw tokens. Other profiles use a deliberately pending adapter. A production email provider must be supplied before verification, reset, or invitation emails can reach users.

## Access and refresh tokens

Access JWTs contain only global identity (`sub` and `email`). Organization ID and role are deliberately absent; every tenant decision loads the current membership from PostgreSQL.

Each login creates a new refresh-token family. Rotation consumes the presented token, creates a linked child in the same family, and records both parent and replacement IDs. Reusing a consumed/revoked token is treated as replay: every active token in that family is revoked while unrelated login families remain active. Password reset uses `revokeAllForUser` to terminate all sessions.

The Center Portal uses a browser-specific adapter over the same authentication services. Its refresh token is delivered only as the `evolve_refresh` HttpOnly cookie scoped to `/api/v1/auth/browser`; login and refresh responses contain only the short-lived access token and safe user fields. The browser keeps that access token in memory, so a page reload recovers the session by rotating the cookie through the browser refresh endpoint. The original JSON refresh-token endpoints remain available for future non-browser clients.

## Organization tenancy and roles

`Organization` is the tenant boundary. A `User` is global; `OWNER`, `ADMIN`, `TEACHER`, and `STUDENT` live only on `OrganizationMembership`, so one user may have different roles in different centers.

- Any member may view organization details.
- `OWNER` and `ADMIN` may update organization metadata and view the admin summary.
- `OWNER`, `ADMIN`, and `TEACHER` may list members and invitations.
- `OWNER` and `ADMIN` may invite `ADMIN`, `TEACHER`, or `STUDENT`; normal invitations can never grant `OWNER`.
- An `ADMIN` may manage only `TEACHER` and `STUDENT` memberships.
- The last `OWNER` can never be demoted or removed.

Invitation acceptance requires an authenticated account whose normalized email exactly matches a valid, unexpired, unrevoked, unaccepted invitation. Acceptance creates at most one membership and consumes the invitation transactionally.

## Classroom lifecycle and roles

A classroom belongs to exactly one organization and has a tenant-unique, normalized code. It starts as `ACTIVE`; archival is explicit and prevents new teacher or student assignments. Dates are optional, but a start date can never be after the end date.

`ClassMember` is the source of truth for actual class access. Organization `OWNER` and `ADMIN` roles can administer every classroom without implicit class-member rows. A `TEACHER` must have a `TEACHER` class assignment, and a `STUDENT` must have a `STUDENT` enrollment. The matching organization membership role is enforced in both the service layer and PostgreSQL. Organization roles cannot be changed or memberships removed while class assignments still exist.

- `OWNER`/`ADMIN`: create, update, archive, assign teachers, manage students, and view rosters.
- Assigned `TEACHER`: view the class and roster and add/remove students.
- Enrolled `STUDENT`: view that class but cannot view the roster.
- Archived classrooms remain readable but reject new assignments and enrollment.

Class lists, rosters, and organization directories are paged and tenant scoped. Bulk enrollment accepts at most 100 input IDs and reports added, already-present, and invalid/ineligible inputs without disclosing cross-tenant user details.

Every tenant-owned lookup used by the API is scoped by `organizationId`. A failed membership check returns `403`; after authorization, a resource absent inside that tenant returns `404`. Composite database foreign keys also prevent classroom and attendance relationships from crossing tenant boundaries.

## Attendance lifecycle and historical roster

An attendance session belongs to one organization and one classroom, and only one session may exist for a class on a given date. A session starts `OPEN`. Creating it copies the class's current `STUDENT` roster into `attendance_session_students`; it does not create fake attendance records. `UNMARKED` is derived whenever a snapshot row has no matching record.

That snapshot is immutable participation history: students enrolled later do not appear in an older session, and removing a student from the current class does not erase older attendance. Membership removal is rejected while either class assignments or attendance history still refer to it. Records use only `PRESENT`, `LATE`, `ABSENT`, or `EXCUSED`.

Single and bulk marking upsert the record for a snapshotted student. Bulk requests accept at most 100 unique student IDs, validate the complete request before writing, and run in one transaction. Finalizing a session is idempotent and makes its records immutable. Only an organization `OWNER` or `ADMIN` can reopen it.

- `OWNER`/`ADMIN`: read and manage attendance for every class in the organization; may reopen finalized sessions.
- Assigned `TEACHER`: read, mark, bulk mark, and finalize attendance only for assigned classes; cannot reopen.
- `STUDENT`: read only their own attendance through `/api/v1/users/me/attendance`.

Attendance history comes from roster snapshots, including `UNMARKED` entries. The common attendance rate is computed as `(PRESENT + LATE) / (PRESENT + LATE + ABSENT + EXCUSED)`. Unmarked entries are excluded, and the rate is `null` when no marked entry exists.

## HTTP endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Create an unverified global user |
| `POST` | `/api/v1/auth/login` | Public | Create an access/refresh pair |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate a refresh token |
| `POST` | `/api/v1/auth/logout` | Public | Idempotently revoke a refresh token |
| `POST` | `/api/v1/auth/browser/login` | Public | Sign in a browser, return an access token, and set the protected refresh cookie |
| `POST` | `/api/v1/auth/browser/refresh` | Public | Rotate the refresh cookie and return a new access token |
| `POST` | `/api/v1/auth/browser/logout` | Public | Revoke and clear the browser refresh cookie |
| `POST` | `/api/v1/auth/email-verification/request` | Public | Request verification without account enumeration |
| `POST` | `/api/v1/auth/email-verification/confirm` | Public | Consume a verification token |
| `POST` | `/api/v1/auth/password-reset/request` | Public | Request reset without account enumeration |
| `POST` | `/api/v1/auth/password-reset/confirm` | Public | Reset password and revoke all sessions |
| `GET` | `/api/v1/users/me` | Bearer | Return identity and live memberships |
| `POST` | `/api/v1/organizations` | Verified bearer | Create an organization and OWNER membership |
| `GET` | `/api/v1/organizations` | Bearer | List only the user's organizations |
| `GET` | `/api/v1/organizations/{organizationId}` | Member | Get organization details |
| `PATCH` | `/api/v1/organizations/{organizationId}` | OWNER/ADMIN | Update name, timezone, or country code |
| `GET` | `/api/v1/organizations/{organizationId}/members` | OWNER/ADMIN/TEACHER | Page through members |
| `PATCH` | `/api/v1/organizations/{organizationId}/members/{membershipId}` | Role-dependent | Change a member role |
| `DELETE` | `/api/v1/organizations/{organizationId}/members/{membershipId}` | Role-dependent | Remove a non-owner member |
| `POST` | `/api/v1/organizations/{organizationId}/invitations` | OWNER/ADMIN | Create and deliver an invitation |
| `GET` | `/api/v1/organizations/{organizationId}/invitations` | OWNER/ADMIN/TEACHER | Page through invitations |
| `DELETE` | `/api/v1/organizations/{organizationId}/invitations/{invitationId}` | OWNER/ADMIN | Revoke an invitation |
| `POST` | `/api/v1/organization-invitations/accept` | Bearer | Accept a matching invitation token |
| `GET` | `/api/v1/organizations/{organizationId}/admin/summary` | OWNER/ADMIN | Return tenant-isolated DB counts |
| `POST` | `/api/v1/organizations/{organizationId}/classes` | OWNER/ADMIN | Create an active classroom |
| `GET` | `/api/v1/organizations/{organizationId}/classes` | Member | List administrable or actually assigned classes |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classroomId}` | Admin or class member | Get details and roster counts |
| `PATCH` | `/api/v1/organizations/{organizationId}/classes/{classroomId}` | OWNER/ADMIN | Update classroom metadata and dates |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/archive` | OWNER/ADMIN | Archive a classroom |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/members` | OWNER/ADMIN/assigned TEACHER | Page through the roster; optionally filter by role |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/teachers` | OWNER/ADMIN | Assign an eligible organization teacher |
| `DELETE` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/teachers/{userId}` | OWNER/ADMIN | Remove a teacher assignment only |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/students` | OWNER/ADMIN/assigned TEACHER | Enroll one eligible organization student |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/students/bulk` | OWNER/ADMIN/assigned TEACHER | Enroll and summarize at most 100 inputs |
| `DELETE` | `/api/v1/organizations/{organizationId}/classes/{classroomId}/students/{userId}` | OWNER/ADMIN/assigned TEACHER | Remove an enrollment only |
| `GET` | `/api/v1/organizations/{organizationId}/students` | OWNER/ADMIN/TEACHER | Search the organization student directory |
| `GET` | `/api/v1/organizations/{organizationId}/teachers` | OWNER/ADMIN | Search the organization teacher directory |
| `GET` | `/api/v1/users/me/classes` | Bearer | List only the user's actual class assignments across organizations |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions` | OWNER/ADMIN/assigned TEACHER | Create an open session and snapshot the current student roster |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions` | OWNER/ADMIN/assigned TEACHER | List sessions, optionally filtered by date range and status |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}` | OWNER/ADMIN/assigned TEACHER | Get session metadata and attendance counts |
| `PUT` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}/records/{studentId}` | OWNER/ADMIN/assigned TEACHER | Upsert one snapshotted student's mark |
| `PUT` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}/records` | OWNER/ADMIN/assigned TEACHER | Atomically upsert at most 100 unique marks |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}/roster` | OWNER/ADMIN/assigned TEACHER | Page through the historical roster and derived status |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}/finalize` | OWNER/ADMIN/assigned TEACHER | Idempotently finalize a session |
| `POST` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/sessions/{sessionId}/reopen` | OWNER/ADMIN | Reopen a finalized session |
| `GET` | `/api/v1/organizations/{organizationId}/classes/{classId}/attendance/summary` | OWNER/ADMIN/assigned TEACHER | Return database-aggregated class counts and rate |
| `GET` | `/api/v1/organizations/{organizationId}/students/{studentId}/attendance` | OWNER/ADMIN or eligible assigned TEACHER | Page through snapshot-based student history |
| `GET` | `/api/v1/organizations/{organizationId}/students/{studentId}/attendance/summary` | OWNER/ADMIN or eligible assigned TEACHER | Return database-aggregated student counts and rate |
| `GET` | `/api/v1/users/me/attendance` | Bearer | Page through the current user's attendance across organizations |
| `GET` | `/actuator/health` | Public | Deployment health check |

Member, invitation, classroom, roster, directory, attendance-session, attendance-roster, and attendance-history lists accept zero-based `page` and `size` query parameters. The API caps page size at 100 to prevent unbounded reads. Classroom lists also accept `status`; class rosters accept `role`; directories accept `query`; attendance session/history queries accept bounded date filters and sessions also accept `status`. All failures use a consistent JSON body with a stable error code, message, timestamp, path, and optional validation details.

## Database migrations

- `V1__create_platform_foundation.sql`: organizations, global users, memberships, classrooms, class members, attendance sessions, and attendance records
- `V2__add_authentication.sql`: password hashes and refresh-token persistence
- `V3__auth_hardening.sql`: email verification, password reset, email state, and refresh-family linkage
- `V4__organization_management.sql`: organization metadata/status and invitations
- `V5__classroom_management.sql`: classroom lifecycle fields, class roles, role-compatible membership foreign keys, and query indexes
- `V6__attendance_management.sql`: OPEN/FINALIZED sessions, one-class-date uniqueness, historical roster snapshots, tenant/role-safe attendance references, marker audit fields, and history/summary indexes

Do not edit an applied migration. Add the next versioned migration instead.

## Environment configuration

| Variable | Local default | Purpose |
| --- | --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/evolve` | JDBC URL |
| `DB_USERNAME` | `evolve` | PostgreSQL user |
| `DB_PASSWORD` | `evolve_local` | Local-only database password |
| `JWT_SECRET` | Local development value | HMAC secret; set a unique value of at least 32 UTF-8 bytes in production |
| `JWT_ACCESS_TTL` | `PT15M` | Access-token lifetime |
| `JWT_REFRESH_TTL` | `P30D` | Refresh-token lifetime |
| `EMAIL_VERIFICATION_TTL` | `P1D` | Verification-token lifetime |
| `PASSWORD_RESET_TTL` | `PT30M` | Reset-token lifetime |
| `ORGANIZATION_INVITATION_TTL` | `P7D` | Invitation lifetime |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:3001,http://localhost:8888` | Comma-separated exact frontend origins |
| `AUTH_COOKIE_SECURE` | `false` (`true` by default in `prod`) | Require HTTPS for the browser refresh cookie |
| `AUTH_COOKIE_SAME_SITE` | `Lax` | `Strict`, `Lax`, or `None`; `None` is rejected unless the cookie is Secure |
| `AUTH_COOKIE_DOMAIN` | empty | Optional cookie domain; leave empty for a host-only cookie |

Never commit production credentials. Credentialed CORS rejects wildcard origins.

PowerShell example:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/evolve"
$env:DB_USERNAME = "evolve"
$env:DB_PASSWORD = "your-local-password"
$env:JWT_SECRET = "replace-with-a-long-random-production-secret"
$env:CORS_ALLOWED_ORIGINS = "https://your-evolve-site.netlify.app"
./mvnw.cmd spring-boot:run --spring.profiles.active=local
```

The configured database and user must already exist. Flyway applies pending migrations during startup.

For production, prefer serving the portal and API on the same site. If they are cross-site, use HTTPS with `AUTH_COOKIE_SECURE=true` and `AUTH_COOKIE_SAME_SITE=None`, and keep `CORS_ALLOWED_ORIGINS` to exact trusted portal origins. Never combine credentialed CORS with a wildcard origin.

## Verification

Default tests stay fast and use H2 in PostgreSQL compatibility mode:

```powershell
./mvnw.cmd test
./mvnw.cmd clean package
```

Run the real PostgreSQL suite separately when Docker is available:

```powershell
./mvnw.cmd verify -Ppostgres-it
```

The Testcontainers profile starts PostgreSQL 17 and validates all Flyway migrations, Hibernate schema validation, membership uniqueness, classroom date/role constraints, tenant composite foreign keys, attendance session/snapshot/record constraints, refresh-family self-references, and verification/reset token constraints. It intentionally does not report success when Docker is unavailable.

H2 tests validate application behavior quickly, but H2 compatibility mode is not evidence that PostgreSQL-specific migrations and constraints work. A release verification should therefore include the Testcontainers profile on a machine with a working Docker daemon.

## Future work

- Teacher Portal and Center Admin frontend
- Curriculum and assignments
- Learning-progress synchronization
- Pronunciation assessment backend under a general learning/pronunciation domain
- Billing and payments
