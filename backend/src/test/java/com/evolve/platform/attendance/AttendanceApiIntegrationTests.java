package com.evolve.platform.attendance;

import com.evolve.platform.auth.JwtService;
import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassMemberRepository;
import com.evolve.platform.classroom.ClassRole;
import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomRepository;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRepository;
import com.evolve.platform.organization.OrganizationRole;
import com.evolve.platform.support.MutableClock;
import com.evolve.platform.support.TestClockConfiguration;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestClockConfiguration.class)
class AttendanceApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private OrganizationMembershipRepository membershipRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private ClassMemberRepository classMemberRepository;

    @Autowired
    private AttendanceSessionRepository sessionRepository;

    @Autowired
    private AttendanceSessionStudentRepository snapshotRepository;

    @Autowired
    private AttendanceRecordRepository recordRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        clock.reset();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
        clock.reset();
    }

    @Test
    void sessionLifecycleEnforcesRolesClassStateDateUniquenessAndTenantScope() throws Exception {
        Account owner = account("session-owner@example.com", "Owner");
        Account admin = account("session-admin@example.com", "Admin");
        Account assignedTeacher = account("session-assigned@example.com", "Assigned Teacher");
        Account unassignedTeacher = account("session-unassigned@example.com", "Unassigned Teacher");
        Account student = account("session-student@example.com", "Student");
        Account otherOwner = account("session-other@example.com", "Other Owner");
        Organization organization = organization("Session Center", "session-center");
        Organization otherOrganization = organization("Other Session Center", "other-session-center");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, admin, OrganizationRole.ADMIN);
        OrganizationMembership teacherMembership = member(
                organization, assignedTeacher, OrganizationRole.TEACHER);
        member(organization, unassignedTeacher, OrganizationRole.TEACHER);
        OrganizationMembership studentMembership = member(
                organization, student, OrganizationRole.STUDENT);
        member(otherOrganization, otherOwner, OrganizationRole.OWNER);
        Classroom classroom = classroom(organization, "Attendance A1", "attendance-a1");
        Classroom archived = classroom(organization, "Archived", "archived-attendance");
        archived.archive();
        classroomRepository.saveAndFlush(archived);
        classMember(organization, classroom, teacherMembership, ClassRole.TEACHER);
        classMember(organization, classroom, studentMembership, ClassRole.STUDENT);

        MvcResult ownerSession = createSession(
                owner, organization, classroom, "2026-09-10", "Morning", "First session")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.totalStudents").value(1))
                .andExpect(jsonPath("$.unmarked").value(1))
                .andExpect(jsonPath("$.present").value(0))
                .andReturn();
        UUID ownerSessionId = UUID.fromString(read(ownerSession, "$.id"));
        createSession(admin, organization, classroom, "2026-09-11", null, null)
                .andExpect(status().isCreated());
        createSession(assignedTeacher, organization, classroom, "2026-09-12", null, null)
                .andExpect(status().isCreated());
        createSession(unassignedTeacher, organization, classroom, "2026-09-13", null, null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));
        createSession(student, organization, classroom, "2026-09-13", null, null)
                .andExpect(status().isForbidden());
        createSession(owner, organization, classroom, "2026-09-10", null, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_SESSION_ALREADY_EXISTS"));
        createSession(owner, organization, archived, "2026-09-10", null, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_ARCHIVED"));

        mockMvc.perform(get(attendancePath(organization, classroom) + "/sessions")
                        .param("fromDate", "2026-09-11")
                        .param("toDate", "2026-09-12")
                        .param("status", "OPEN")
                        .header("Authorization", bearer(assignedTeacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].sessionDate").value("2026-09-12"));
        mockMvc.perform(get(attendancePath(organization, classroom) + "/sessions")
                        .param("fromDate", "2026-10-01")
                        .param("toDate", "2026-09-01")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_DATE_INVALID"));
        mockMvc.perform(get(sessionPath(organization, classroom, ownerSessionId))
                        .header("Authorization", bearer(otherOwner)))
                .andExpect(status().isForbidden());
        mark(otherOwner, organization, classroom, ownerSessionId, student.user().getId(), "PRESENT", null)
                .andExpect(status().isForbidden());
        classSummary(otherOwner, organization, classroom)
                .andExpect(status().isForbidden());
        mockMvc.perform(get(sessionPath(organization, classroom, UUID.randomUUID()))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_SESSION_NOT_FOUND"));
    }

    @Test
    void rosterSnapshotSurvivesRemovalAndExcludesStudentsAddedLater() throws Exception {
        Account owner = account("snapshot-owner@example.com", "Owner");
        Account first = account("snapshot-first@example.com", "First Student");
        Account second = account("snapshot-second@example.com", "Second Student");
        Account later = account("snapshot-later@example.com", "Later Student");
        Organization organization = organization("Snapshot Center", "snapshot-center");
        member(organization, owner, OrganizationRole.OWNER);
        OrganizationMembership firstMembership = member(
                organization, first, OrganizationRole.STUDENT);
        OrganizationMembership secondMembership = member(
                organization, second, OrganizationRole.STUDENT);
        OrganizationMembership laterMembership = member(
                organization, later, OrganizationRole.STUDENT);
        Classroom classroom = classroom(organization, "Snapshot", "snapshot");
        classMember(organization, classroom, firstMembership, ClassRole.STUDENT);
        classMember(organization, classroom, secondMembership, ClassRole.STUDENT);

        UUID sessionId = sessionId(createSession(
                owner, organization, classroom, "2026-09-10", null, null).andReturn());
        classMember(organization, classroom, laterMembership, ClassRole.STUDENT);
        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/classes/{classId}/students/{studentId}",
                        organization.getId(), classroom.getId(), first.user().getId())
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isNoContent());

        MvcResult roster = mockMvc.perform(get(sessionPath(organization, classroom, sessionId) + "/roster")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andReturn();
        String rosterBody = roster.getResponse().getContentAsString();
        assertThat(rosterBody)
                .contains(first.user().getId().toString(), second.user().getId().toString())
                .doesNotContain(later.user().getId().toString());
        assertThat(recordRepository.count()).isZero();
        assertThat(snapshotRepository.count()).isEqualTo(2);
        assertThat(classMemberRepository
                .existsByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
                        organization.getId(), classroom.getId(), first.user().getId(), ClassRole.STUDENT))
                .isFalse();
        assertThat(membershipRepository.findById(firstMembership.getId())).isPresent();

        mockMvc.perform(get("/api/v1/organizations/{organizationId}/students/{studentId}/attendance",
                        organization.getId(), first.user().getId())
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].status").value(org.hamcrest.Matchers.nullValue()));
        mockMvc.perform(get("/api/v1/users/me/attendance")
                        .header("Authorization", bearer(first)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void markingSupportsEveryStatusUpsertsAndRejectsUnauthorizedOrUnsnapshottedUsers() throws Exception {
        Account owner = account("mark-owner@example.com", "Owner");
        Account assignedTeacher = account("mark-teacher@example.com", "Assigned Teacher");
        Account unassignedTeacher = account("mark-unassigned@example.com", "Unassigned Teacher");
        Account first = account("mark-first@example.com", "First");
        Account second = account("mark-second@example.com", "Second");
        Account third = account("mark-third@example.com", "Third");
        Account fourth = account("mark-fourth@example.com", "Fourth");
        Account outsider = account("mark-outsider@example.com", "Outsider");
        Organization organization = organization("Mark Center", "mark-center");
        member(organization, owner, OrganizationRole.OWNER);
        OrganizationMembership teacherMembership = member(
                organization, assignedTeacher, OrganizationRole.TEACHER);
        member(organization, unassignedTeacher, OrganizationRole.TEACHER);
        Classroom classroom = classroom(organization, "Mark", "mark");
        classMember(organization, classroom, teacherMembership, ClassRole.TEACHER);
        for (Account student : List.of(first, second, third, fourth)) {
            OrganizationMembership membership = member(
                    organization, student, OrganizationRole.STUDENT);
            classMember(organization, classroom, membership, ClassRole.STUDENT);
        }
        UUID sessionId = sessionId(createSession(
                assignedTeacher, organization, classroom, "2026-09-10", null, null).andReturn());

        mark(owner, organization, classroom, sessionId, first.user().getId(), "ABSENT", "Initial")
                .andExpect(status().isOk());
        mark(owner, organization, classroom, sessionId, first.user().getId(), "PRESENT", "Corrected")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PRESENT"))
                .andExpect(jsonPath("$.note").value("Corrected"));
        mark(assignedTeacher, organization, classroom, sessionId, second.user().getId(), "ABSENT", null)
                .andExpect(status().isOk());
        mark(assignedTeacher, organization, classroom, sessionId, third.user().getId(), "LATE", null)
                .andExpect(status().isOk());
        mark(assignedTeacher, organization, classroom, sessionId, fourth.user().getId(), "EXCUSED", null)
                .andExpect(status().isOk());
        assertThat(recordRepository.count()).isEqualTo(4);

        mark(owner, organization, classroom, sessionId, first.user().getId(), "UNKNOWN", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_ATTENDANCE_STATUS"));
        mark(owner, organization, classroom, sessionId, outsider.user().getId(), "PRESENT", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("STUDENT_NOT_IN_ATTENDANCE_SESSION"));
        mark(unassignedTeacher, organization, classroom, sessionId, first.user().getId(), "PRESENT", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));

        mockMvc.perform(get(sessionPath(organization, classroom, sessionId))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.present").value(1))
                .andExpect(jsonPath("$.absent").value(1))
                .andExpect(jsonPath("$.late").value(1))
                .andExpect(jsonPath("$.excused").value(1))
                .andExpect(jsonPath("$.unmarked").value(0));
        mockMvc.perform(get(sessionPath(organization, classroom, sessionId) + "/roster")
                        .header("Authorization", bearer(assignedTeacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].markedBy.userId").exists());
    }

    @Test
    void bulkMarkingIsValidatedBeforeMutationAndRemainsAtomic() throws Exception {
        Account owner = account("bulk-attendance-owner@example.com", "Owner");
        Account first = account("bulk-attendance-first@example.com", "First");
        Account second = account("bulk-attendance-second@example.com", "Second");
        Account third = account("bulk-attendance-third@example.com", "Third");
        Organization organization = organization("Bulk Attendance", "bulk-attendance");
        member(organization, owner, OrganizationRole.OWNER);
        Classroom classroom = classroom(organization, "Bulk", "bulk-attendance");
        for (Account student : List.of(first, second, third)) {
            OrganizationMembership membership = member(
                    organization, student, OrganizationRole.STUDENT);
            classMember(organization, classroom, membership, ClassRole.STUDENT);
        }
        UUID sessionId = sessionId(createSession(
                owner, organization, classroom, "2026-09-10", null, null).andReturn());
        mark(owner, organization, classroom, sessionId, first.user().getId(), "PRESENT", null)
                .andExpect(status().isOk());

        bulkMark(owner, organization, classroom, sessionId, """
                {"records":[
                  {"studentId":"%s","status":"LATE","note":"Updated"},
                  {"studentId":"%s","status":"ABSENT"}
                ]}
                """.formatted(first.user().getId(), second.user().getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.records.length()").value(2));
        assertThat(recordRepository.count()).isEqualTo(2);
        assertStatus(organization, classroom, sessionId, first, AttendanceStatus.LATE);

        bulkMark(owner, organization, classroom, sessionId, """
                {"records":[
                  {"studentId":"%s","status":"PRESENT"},
                  {"studentId":"%s","status":"ABSENT"}
                ]}
                """.formatted(second.user().getId(), second.user().getId()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DUPLICATE_ATTENDANCE_ENTRY"));
        assertStatus(organization, classroom, sessionId, second, AttendanceStatus.ABSENT);

        bulkMark(owner, organization, classroom, sessionId, """
                {"records":[
                  {"studentId":"%s","status":"PRESENT"},
                  {"studentId":"%s","status":"LATE"}
                ]}
                """.formatted(second.user().getId(), UUID.randomUUID()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("STUDENT_NOT_IN_ATTENDANCE_SESSION"));
        assertStatus(organization, classroom, sessionId, second, AttendanceStatus.ABSENT);

        bulkMark(owner, organization, classroom, sessionId, "{\"records\":[null]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        String oversized = IntStream.range(0, 101)
                .mapToObj(index -> "{\"studentId\":\"" + UUID.randomUUID()
                        + "\",\"status\":\"PRESENT\"}")
                .reduce((left, right) -> left + "," + right)
                .orElseThrow();
        bulkMark(owner, organization, classroom, sessionId,
                "{\"records\":[" + oversized + "]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_BULK_LIMIT_EXCEEDED"));
        assertThat(recordRepository.count()).isEqualTo(2);
    }

    @Test
    void finalizationIsIdempotentBlocksEditsAndReopenIsAdministrative() throws Exception {
        Account owner = account("final-owner@example.com", "Owner");
        Account admin = account("final-admin@example.com", "Admin");
        Account teacher = account("final-teacher@example.com", "Teacher");
        Account student = account("final-student@example.com", "Student");
        Organization organization = organization("Final Center", "final-center");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, admin, OrganizationRole.ADMIN);
        OrganizationMembership teacherMembership = member(
                organization, teacher, OrganizationRole.TEACHER);
        OrganizationMembership studentMembership = member(
                organization, student, OrganizationRole.STUDENT);
        Classroom classroom = classroom(organization, "Final", "final");
        classMember(organization, classroom, teacherMembership, ClassRole.TEACHER);
        classMember(organization, classroom, studentMembership, ClassRole.STUDENT);
        UUID sessionId = sessionId(createSession(
                teacher, organization, classroom, "2026-09-10", null, null).andReturn());

        finalizeSession(teacher, organization, classroom, sessionId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINALIZED"));
        finalizeSession(teacher, organization, classroom, sessionId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINALIZED"));
        mark(owner, organization, classroom, sessionId, student.user().getId(), "PRESENT", null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_SESSION_FINALIZED"));
        bulkMark(owner, organization, classroom, sessionId, """
                {"records":[{"studentId":"%s","status":"PRESENT"}]}
                """.formatted(student.user().getId()))
                .andExpect(status().isConflict());
        reopen(teacher, organization, classroom, sessionId)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ATTENDANCE_REOPEN_FORBIDDEN"));
        reopen(owner, organization, classroom, sessionId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"));
        mark(owner, organization, classroom, sessionId, student.user().getId(), "PRESENT", null)
                .andExpect(status().isOk());
        finalizeSession(owner, organization, classroom, sessionId).andExpect(status().isOk());
        reopen(admin, organization, classroom, sessionId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"));

        classroom.archive();
        classroomRepository.saveAndFlush(classroom);
        mockMvc.perform(get(sessionPath(organization, classroom, sessionId))
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk());
        mockMvc.perform(get(sessionPath(organization, classroom, sessionId) + "/roster")
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk());
    }

    @Test
    void historyUsesSnapshotsAndTeachersSeeOnlyTheirAssignedClasses() throws Exception {
        Account owner = account("history-owner@example.com", "Owner");
        Account firstTeacher = account("history-teacher-a@example.com", "Teacher A");
        Account secondTeacher = account("history-teacher-b@example.com", "Teacher B");
        Account unassignedTeacher = account("history-unassigned@example.com", "Unassigned");
        Account student = account("history-student@example.com", "Student");
        Account otherStudent = account("history-other-student@example.com", "Other Student");
        Organization organization = organization("History Center", "history-center");
        member(organization, owner, OrganizationRole.OWNER);
        OrganizationMembership firstTeacherMembership = member(
                organization, firstTeacher, OrganizationRole.TEACHER);
        OrganizationMembership secondTeacherMembership = member(
                organization, secondTeacher, OrganizationRole.TEACHER);
        member(organization, unassignedTeacher, OrganizationRole.TEACHER);
        OrganizationMembership studentMembership = member(
                organization, student, OrganizationRole.STUDENT);
        member(organization, otherStudent, OrganizationRole.STUDENT);
        Classroom firstClass = classroom(organization, "Class A", "history-a");
        Classroom secondClass = classroom(organization, "Class B", "history-b");
        classMember(organization, firstClass, firstTeacherMembership, ClassRole.TEACHER);
        classMember(organization, secondClass, secondTeacherMembership, ClassRole.TEACHER);
        classMember(organization, firstClass, studentMembership, ClassRole.STUDENT);
        classMember(organization, secondClass, studentMembership, ClassRole.STUDENT);

        UUID firstSession = sessionId(createSession(
                owner, organization, firstClass, "2026-09-10", null, null).andReturn());
        UUID unmarkedSession = sessionId(createSession(
                owner, organization, firstClass, "2026-09-11", null, null).andReturn());
        UUID secondSession = sessionId(createSession(
                owner, organization, secondClass, "2026-09-12", null, null).andReturn());
        mark(owner, organization, firstClass, firstSession, student.user().getId(), "PRESENT", null)
                .andExpect(status().isOk());
        mark(owner, organization, secondClass, secondSession, student.user().getId(), "ABSENT", null)
                .andExpect(status().isOk());

        mockMvc.perform(get(studentHistoryPath(organization, student))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[1].sessionId").value(unmarkedSession.toString()))
                .andExpect(jsonPath("$.content[1].status").value(org.hamcrest.Matchers.nullValue()));
        mockMvc.perform(get(studentHistoryPath(organization, student))
                        .header("Authorization", bearer(firstTeacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].classId").value(firstClass.getId().toString()));
        mockMvc.perform(get(studentHistoryPath(organization, student))
                        .header("Authorization", bearer(secondTeacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].classId").value(secondClass.getId().toString()));
        mockMvc.perform(get(studentHistoryPath(organization, student))
                        .header("Authorization", bearer(unassignedTeacher)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));
        mockMvc.perform(get(studentHistoryPath(organization, student))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/users/me/attendance")
                        .param("fromDate", "2026-09-11")
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get("/api/v1/users/me/attendance")
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get(studentHistoryPath(organization, student) + "/summary")
                        .header("Authorization", bearer(firstTeacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionsConsidered").value(2))
                .andExpect(jsonPath("$.present").value(1))
                .andExpect(jsonPath("$.unmarked").value(1))
                .andExpect(jsonPath("$.attendanceRate").value(1.0));
    }

    @Test
    void summariesUseDatabaseCountsAndOneConsistentAttendanceRateFormula() throws Exception {
        Account owner = account("summary-attendance-owner@example.com", "Owner");
        Account first = account("summary-attendance-first@example.com", "First");
        Account second = account("summary-attendance-second@example.com", "Second");
        Account third = account("summary-attendance-third@example.com", "Third");
        Account fourth = account("summary-attendance-fourth@example.com", "Fourth");
        Organization organization = organization("Summary Attendance", "summary-attendance");
        member(organization, owner, OrganizationRole.OWNER);
        Classroom classroom = classroom(organization, "Summary", "summary-attendance");
        for (Account student : List.of(first, second, third, fourth)) {
            OrganizationMembership membership = member(
                    organization, student, OrganizationRole.STUDENT);
            classMember(organization, classroom, membership, ClassRole.STUDENT);
        }
        UUID firstSession = sessionId(createSession(
                owner, organization, classroom, "2026-09-10", null, null).andReturn());
        createSession(owner, organization, classroom, "2026-09-11", null, null)
                .andExpect(status().isCreated());

        classSummary(owner, organization, classroom)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionCount").value(2))
                .andExpect(jsonPath("$.studentSnapshotCount").value(8))
                .andExpect(jsonPath("$.unmarkedCount").value(8))
                .andExpect(jsonPath("$.attendanceRate").value(org.hamcrest.Matchers.nullValue()));

        mark(owner, organization, classroom, firstSession, first.user().getId(), "PRESENT", null)
                .andExpect(status().isOk());
        mark(owner, organization, classroom, firstSession, second.user().getId(), "LATE", null)
                .andExpect(status().isOk());
        mark(owner, organization, classroom, firstSession, third.user().getId(), "ABSENT", null)
                .andExpect(status().isOk());
        mark(owner, organization, classroom, firstSession, fourth.user().getId(), "EXCUSED", null)
                .andExpect(status().isOk());

        classSummary(owner, organization, classroom)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.presentCount").value(1))
                .andExpect(jsonPath("$.lateCount").value(1))
                .andExpect(jsonPath("$.absentCount").value(1))
                .andExpect(jsonPath("$.excusedCount").value(1))
                .andExpect(jsonPath("$.unmarkedCount").value(4))
                .andExpect(jsonPath("$.attendanceRate").value(0.5));
        mockMvc.perform(get(studentHistoryPath(organization, first) + "/summary")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionsConsidered").value(2))
                .andExpect(jsonPath("$.present").value(1))
                .andExpect(jsonPath("$.unmarked").value(1))
                .andExpect(jsonPath("$.attendanceRate").value(1.0));
    }

    private Account account(String email, String displayName) {
        User user = userRepository.saveAndFlush(new User(email, displayName, "test-password-hash"));
        return new Account(user, jwtService.issue(user).value());
    }

    private Organization organization(String name, String slug) {
        return organizationRepository.saveAndFlush(new Organization(name, slug));
    }

    private OrganizationMembership member(
            Organization organization,
            Account account,
            OrganizationRole role) {
        return membershipRepository.saveAndFlush(new OrganizationMembership(
                organization, account.user(), role));
    }

    private Classroom classroom(Organization organization, String name, String code) {
        return classroomRepository.saveAndFlush(new Classroom(organization, name, code));
    }

    private ClassMember classMember(
            Organization organization,
            Classroom classroom,
            OrganizationMembership membership,
            ClassRole role) {
        return classMemberRepository.saveAndFlush(new ClassMember(
                organization, classroom, membership, role));
    }

    private ResultActions createSession(
            Account actor,
            Organization organization,
            Classroom classroom,
            String sessionDate,
            String title,
            String note) throws Exception {
        String body = "{\"sessionDate\":\"" + sessionDate + "\""
                + property("title", title)
                + property("note", note)
                + "}";
        return mockMvc.perform(post(attendancePath(organization, classroom) + "/sessions")
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions mark(
            Account actor,
            Organization organization,
            Classroom classroom,
            UUID sessionId,
            UUID studentId,
            String attendanceStatus,
            String note) throws Exception {
        String body = "{\"status\":\"" + attendanceStatus + "\""
                + property("note", note)
                + "}";
        return mockMvc.perform(put(sessionPath(organization, classroom, sessionId)
                        + "/records/{studentId}", studentId)
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions bulkMark(
            Account actor,
            Organization organization,
            Classroom classroom,
            UUID sessionId,
            String body) throws Exception {
        return mockMvc.perform(put(sessionPath(organization, classroom, sessionId) + "/records")
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions finalizeSession(
            Account actor,
            Organization organization,
            Classroom classroom,
            UUID sessionId) throws Exception {
        return mockMvc.perform(post(sessionPath(organization, classroom, sessionId) + "/finalize")
                .header("Authorization", bearer(actor)));
    }

    private ResultActions reopen(
            Account actor,
            Organization organization,
            Classroom classroom,
            UUID sessionId) throws Exception {
        return mockMvc.perform(post(sessionPath(organization, classroom, sessionId) + "/reopen")
                .header("Authorization", bearer(actor)));
    }

    private ResultActions classSummary(
            Account actor,
            Organization organization,
            Classroom classroom) throws Exception {
        return mockMvc.perform(get(attendancePath(organization, classroom) + "/summary")
                .header("Authorization", bearer(actor)));
    }

    private void assertStatus(
            Organization organization,
            Classroom classroom,
            UUID sessionId,
            Account student,
            AttendanceStatus expected) {
        assertThat(recordRepository
                .findByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_Id(
                        organization.getId(),
                        classroom.getId(),
                        sessionId,
                        student.user().getId()))
                .hasValueSatisfying(record -> assertThat(record.getStatus()).isEqualTo(expected));
    }

    private static String attendancePath(Organization organization, Classroom classroom) {
        return "/api/v1/organizations/" + organization.getId()
                + "/classes/" + classroom.getId() + "/attendance";
    }

    private static String sessionPath(
            Organization organization,
            Classroom classroom,
            UUID sessionId) {
        return attendancePath(organization, classroom) + "/sessions/" + sessionId;
    }

    private static String studentHistoryPath(Organization organization, Account student) {
        return "/api/v1/organizations/" + organization.getId()
                + "/students/" + student.user().getId() + "/attendance";
    }

    private static UUID sessionId(MvcResult result) throws Exception {
        return UUID.fromString(read(result, "$.id"));
    }

    private static String property(String name, String value) {
        return value == null ? "" : ",\"" + name + "\":\"" + value + "\"";
    }

    private static String bearer(Account account) {
        return "Bearer " + account.accessToken();
    }

    private static String read(MvcResult result, String path) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), path);
    }

    private void cleanDatabase() {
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

    private record Account(User user, String accessToken) {
    }
}
