package com.evolve.platform.postgres;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "evolve.auth.jwt-secret=testcontainers-only-jwt-secret-at-least-thirty-two-bytes",
        "evolve.auth.cors-allowed-origins=http://localhost:3000"
})
@Testcontainers
class PostgresFoundationIT {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine")
            .withDatabaseName("evolve_test")
            .withUsername("evolve_test")
            .withPassword("evolve_test");

    @DynamicPropertySource
    static void postgresProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.flyway.enabled", () -> true);
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanDatabase() {
        List.of(
                "organization_invitations",
                "password_reset_tokens",
                "email_verification_tokens",
                "refresh_tokens",
                "attendance_records",
                "attendance_session_students",
                "attendance_sessions",
                "class_members",
                "classes",
                "organization_memberships",
                "organizations",
                "users").forEach(table -> jdbcTemplate.update("DELETE FROM " + table));
    }

    @Test
    void appliesAllFlywayMigrationsAndValidatesHibernateMappings() {
        Integer migrationCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = TRUE",
                Integer.class);
        String currentVersion = jdbcTemplate.queryForObject(
                "SELECT version FROM flyway_schema_history WHERE success = TRUE "
                        + "ORDER BY installed_rank DESC LIMIT 1",
                String.class);

        assertThat(migrationCount).isEqualTo(6);
        assertThat(currentVersion).isEqualTo("6");
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM organizations", Integer.class))
                .isZero();
    }

    @Test
    void enforcesMembershipAndTenantCompositeConstraints() {
        UUID organizationA = UUID.randomUUID();
        UUID organizationB = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID membershipA = UUID.randomUUID();
        UUID classB = UUID.randomUUID();

        insertOrganization(organizationA, "postgres-a-" + organizationA);
        insertOrganization(organizationB, "postgres-b-" + organizationB);
        insertUser(userId, "postgres-" + userId + "@example.com");
        insertMembership(membershipA, organizationA, userId, "STUDENT");
        jdbcTemplate.update(
                "INSERT INTO classes (id, organization_id, name, code) VALUES (?, ?, ?, ?)",
                classB, organizationB, "PostgreSQL class", fixtureCode("tenant", classB));

        assertThatThrownBy(() -> insertMembership(
                UUID.randomUUID(), organizationA, userId, "STUDENT"))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO class_members (id, organization_id, class_id, membership_id, class_role) "
                        + "VALUES (?, ?, ?, ?, ?)",
                UUID.randomUUID(), organizationB, classB, membershipA, "STUDENT"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesClassroomDatesRolesAndMembershipCompatibility() {
        UUID organizationId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();
        UUID studentMembershipId = UUID.randomUUID();
        UUID classroomId = UUID.randomUUID();

        insertOrganization(organizationId, "classroom-constraints-" + organizationId);
        insertUser(studentId, "classroom-constraints-" + studentId + "@example.com");
        insertMembership(studentMembershipId, organizationId, studentId, "STUDENT");
        jdbcTemplate.update(
                "INSERT INTO classes (id, organization_id, name, code, status, start_date, end_date) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?)",
                classroomId,
                organizationId,
                "PostgreSQL classroom",
                fixtureCode("dates", classroomId),
                "ACTIVE",
                java.time.LocalDate.of(2026, 9, 1),
                java.time.LocalDate.of(2026, 12, 20));

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO class_members (id, organization_id, class_id, membership_id, class_role) "
                        + "VALUES (?, ?, ?, ?, ?)",
                UUID.randomUUID(), organizationId, classroomId, studentMembershipId, "TEACHER"))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO classes (id, organization_id, name, code, status, start_date, end_date) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(),
                organizationId,
                "Invalid dates",
                fixtureCode("invalid", UUID.randomUUID()),
                "ACTIVE",
                java.time.LocalDate.of(2026, 12, 20),
                java.time.LocalDate.of(2026, 9, 1)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesRefreshFamilyRelationshipsAndTokenConstraints() {
        UUID userId = UUID.randomUUID();
        UUID rootId = UUID.randomUUID();
        UUID childId = UUID.randomUUID();
        OffsetDateTime expiry = OffsetDateTime.now().plusDays(1);

        insertUser(userId, "tokens-" + userId + "@example.com");
        insertRefreshToken(rootId, userId, hash('a'), expiry, rootId, null);
        insertRefreshToken(childId, userId, hash('b'), expiry, rootId, rootId);
        jdbcTemplate.update(
                "UPDATE refresh_tokens SET replaced_by_token_id = ? WHERE id = ?",
                childId, rootId);

        assertThat(jdbcTemplate.queryForObject(
                "SELECT family_id FROM refresh_tokens WHERE id = ?",
                UUID.class,
                childId)).isEqualTo(rootId);

        assertThatThrownBy(() -> insertRefreshToken(
                UUID.randomUUID(), userId, hash('c'), expiry, rootId, UUID.randomUUID()))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO email_verification_tokens "
                        + "(id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
                UUID.randomUUID(), userId, "too-short", expiry))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO password_reset_tokens "
                        + "(id, user_id, token_hash, expires_at, created_at, updated_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(), userId, hash('d'), expiry, expiry, expiry))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesAttendanceSnapshotTenantRoleAndUniquenessConstraints() {
        UUID organizationA = UUID.randomUUID();
        UUID organizationB = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();
        UUID teacherId = UUID.randomUUID();
        UUID studentMembershipId = UUID.randomUUID();
        UUID teacherMembershipId = UUID.randomUUID();
        UUID classroomId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID snapshotId = UUID.randomUUID();
        LocalDate sessionDate = LocalDate.of(2026, 9, 11);

        insertOrganization(organizationA, "attendance-a-" + organizationA);
        insertOrganization(organizationB, "attendance-b-" + organizationB);
        insertUser(ownerId, "attendance-owner-" + ownerId + "@example.com");
        insertUser(studentId, "attendance-student-" + studentId + "@example.com");
        insertUser(teacherId, "attendance-teacher-" + teacherId + "@example.com");
        insertMembership(studentMembershipId, organizationA, studentId, "STUDENT");
        insertMembership(teacherMembershipId, organizationA, teacherId, "TEACHER");
        insertClassroom(classroomId, organizationA, fixtureCode("attendance", classroomId));
        insertAttendanceSession(sessionId, organizationA, classroomId, sessionDate, ownerId);
        insertAttendanceSnapshot(
                snapshotId,
                organizationA,
                classroomId,
                sessionId,
                studentId,
                studentMembershipId,
                "STUDENT");

        assertThatThrownBy(() -> insertAttendanceSession(
                UUID.randomUUID(), organizationA, classroomId, sessionDate, ownerId))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> insertAttendanceSnapshot(
                UUID.randomUUID(),
                organizationA,
                classroomId,
                sessionId,
                teacherId,
                teacherMembershipId,
                "STUDENT"))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> insertAttendanceSnapshot(
                UUID.randomUUID(),
                organizationB,
                classroomId,
                sessionId,
                studentId,
                studentMembershipId,
                "STUDENT"))
                .isInstanceOf(DataIntegrityViolationException.class);

        insertAttendanceRecord(
                UUID.randomUUID(),
                organizationA,
                classroomId,
                sessionId,
                snapshotId,
                studentMembershipId,
                ownerId);

        assertThatThrownBy(() -> insertAttendanceRecord(
                UUID.randomUUID(),
                organizationA,
                classroomId,
                sessionId,
                snapshotId,
                studentMembershipId,
                ownerId))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private void insertOrganization(UUID id, String slug) {
        jdbcTemplate.update(
                "INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)",
                id, "PostgreSQL organization", slug);
    }

    private void insertUser(UUID id, String email) {
        jdbcTemplate.update(
                "INSERT INTO users (id, email, display_name, password_hash) VALUES (?, ?, ?, ?)",
                id, email, "PostgreSQL user", "$2a$10$testcontainers.only.not.a.real.password.hash");
    }

    private void insertMembership(UUID id, UUID organizationId, UUID userId, String role) {
        jdbcTemplate.update(
                "INSERT INTO organization_memberships (id, organization_id, user_id, role) "
                        + "VALUES (?, ?, ?, ?)",
                id, organizationId, userId, role);
    }

    private void insertRefreshToken(
            UUID id,
            UUID userId,
            String tokenHash,
            OffsetDateTime expiresAt,
            UUID familyId,
            UUID parentTokenId) {
        jdbcTemplate.update(
                "INSERT INTO refresh_tokens "
                        + "(id, user_id, token_hash, expires_at, family_id, parent_token_id) "
                        + "VALUES (?, ?, ?, ?, ?, ?)",
                id, userId, tokenHash, expiresAt, familyId, parentTokenId);
    }

    private void insertClassroom(UUID id, UUID organizationId, String code) {
        jdbcTemplate.update(
                "INSERT INTO classes (id, organization_id, name, code) VALUES (?, ?, ?, ?)",
                id, organizationId, "PostgreSQL attendance class", code);
    }

    private void insertAttendanceSession(
            UUID id,
            UUID organizationId,
            UUID classroomId,
            LocalDate sessionDate,
            UUID createdByUserId) {
        jdbcTemplate.update(
                "INSERT INTO attendance_sessions "
                        + "(id, organization_id, class_id, session_date, title, status, created_by_user_id) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?)",
                id,
                organizationId,
                classroomId,
                sessionDate,
                "PostgreSQL attendance",
                "OPEN",
                createdByUserId);
    }

    private void insertAttendanceSnapshot(
            UUID id,
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID studentId,
            UUID studentMembershipId,
            String studentRole) {
        jdbcTemplate.update(
                "INSERT INTO attendance_session_students "
                        + "(id, organization_id, class_id, attendance_session_id, student_user_id, "
                        + "student_membership_id, student_role) VALUES (?, ?, ?, ?, ?, ?, ?)",
                id,
                organizationId,
                classroomId,
                sessionId,
                studentId,
                studentMembershipId,
                studentRole);
    }

    private void insertAttendanceRecord(
            UUID id,
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID snapshotId,
            UUID studentMembershipId,
            UUID markedByUserId) {
        jdbcTemplate.update(
                "INSERT INTO attendance_records "
                        + "(id, organization_id, class_id, attendance_session_id, "
                        + "attendance_session_student_id, student_membership_id, status, marked_at, "
                        + "marked_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                id,
                organizationId,
                classroomId,
                sessionId,
                snapshotId,
                studentMembershipId,
                "PRESENT",
                OffsetDateTime.now(),
                markedByUserId);
    }

    private String hash(char character) {
        return String.valueOf(character).repeat(64);
    }

    private String fixtureCode(String prefix, UUID id) {
        return prefix + "-" + id.toString().substring(0, 8);
    }
}
