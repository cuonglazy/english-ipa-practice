package com.evolve.platform.classroom;

import com.evolve.platform.auth.JwtService;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRepository;
import com.evolve.platform.organization.OrganizationRole;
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

import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestClockConfiguration.class)
class ClassroomApiIntegrationTests {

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
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        cleanDatabase();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    @Test
    void createUpdateArchiveAndCodesFollowAdministrationAndTenantRules() throws Exception {
        Account owner = account("owner@example.com", "Owner");
        Account admin = account("admin@example.com", "Admin");
        Account teacher = account("teacher@example.com", "Teacher");
        Account student = account("student@example.com", "Student");
        Account otherOwner = account("other-owner@example.com", "Other Owner");
        Organization organization = organization("Main Center", "main-center");
        Organization otherOrganization = organization("Other Center", "other-center");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, admin, OrganizationRole.ADMIN);
        member(organization, teacher, OrganizationRole.TEACHER);
        member(organization, student, OrganizationRole.STUDENT);
        member(otherOrganization, otherOwner, OrganizationRole.OWNER);

        MvcResult created = createClass(owner, organization, "Beginner English", null,
                "A practical starter class", "2026-09-01", "2026-12-20")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("beginner-english"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.description").value("A practical starter class"))
                .andReturn();
        UUID classroomId = UUID.fromString(read(created, "$.id"));

        createClass(admin, organization, "Beginner English", null, null, null, null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("beginner-english-2"));
        createClass(admin, organization, "Duplicate", "beginner-english", null, null, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_CODE_EXISTS"));
        createClass(otherOwner, otherOrganization, "Same code elsewhere", "beginner-english", null, null, null)
                .andExpect(status().isCreated());
        createClass(owner, organization, "Invalid dates", null, null, "2026-12-20", "2026-09-01")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_CLASS_DATES"));
        createClass(teacher, organization, "Blocked teacher class", null, null, null, null)
                .andExpect(status().isForbidden());
        createClass(student, organization, "Blocked student class", null, null, null, null)
                .andExpect(status().isForbidden());

        mockMvc.perform(patch(classPath(organization, classroomId))
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Beginner English Plus","description":"Updated","endDate":"2027-01-15"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Beginner English Plus"))
                .andExpect(jsonPath("$.code").value("beginner-english"))
                .andExpect(jsonPath("$.endDate").value("2027-01-15"));

        mockMvc.perform(post(classPath(organization, classroomId) + "/archive")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARCHIVED"));
        addStudent(owner, organization, classroomId, student.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_ARCHIVED"));
    }

    @Test
    void classListingsAndDetailsExposeOnlyRealAssignments() throws Exception {
        Account owner = account("list-owner@example.com", "Owner");
        Account teacher = account("list-teacher@example.com", "Teacher");
        Account unassignedTeacher = account("list-unassigned@example.com", "Unassigned");
        Account student = account("list-student@example.com", "Student");
        Account unrelatedStudent = account("list-unrelated@example.com", "Unrelated");
        Organization organization = organization("List Center", "list-center");
        member(organization, owner, OrganizationRole.OWNER);
        OrganizationMembership teacherMembership = member(organization, teacher, OrganizationRole.TEACHER);
        member(organization, unassignedTeacher, OrganizationRole.TEACHER);
        OrganizationMembership studentMembership = member(organization, student, OrganizationRole.STUDENT);
        member(organization, unrelatedStudent, OrganizationRole.STUDENT);
        Classroom alpha = classroom(organization, "Alpha", "alpha");
        Classroom beta = classroom(organization, "Beta", "beta");
        Classroom archived = classroom(organization, "Old", "old");
        archived.archive();
        classroomRepository.saveAndFlush(archived);
        classMemberRepository.saveAndFlush(new ClassMember(
                organization, alpha, teacherMembership, ClassRole.TEACHER));
        classMemberRepository.saveAndFlush(new ClassMember(
                organization, beta, studentMembership, ClassRole.STUDENT));

        listClasses(owner, organization, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3));
        listClasses(owner, organization, "ACTIVE")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        listClasses(teacher, organization, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(alpha.getId().toString()));
        listClasses(student, organization, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(beta.getId().toString()));
        listClasses(unassignedTeacher, organization, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get(classPath(organization, alpha.getId()))
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teacherCount").value(1))
                .andExpect(jsonPath("$.studentCount").value(0));
        mockMvc.perform(get(classPath(organization, alpha.getId()))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
        mockMvc.perform(get(classPath(organization, beta.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk());
        mockMvc.perform(get(classPath(organization, alpha.getId()))
                        .header("Authorization", bearer(unassignedTeacher)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));
        mockMvc.perform(get(classPath(organization, alpha.getId()))
                        .header("Authorization", bearer(unrelatedStudent)))
                .andExpect(status().isForbidden());
    }

    @Test
    void teacherAssignmentIsRoleSafeAndOrganizationRoleChangesRequireCleanup() throws Exception {
        Account owner = account("assign-owner@example.com", "Owner");
        Account teacher = account("assign-teacher@example.com", "Teacher");
        Account student = account("assign-student@example.com", "Student");
        Account outsider = account("assign-outsider@example.com", "Outsider");
        Organization organization = organization("Assign Center", "assign-center");
        member(organization, owner, OrganizationRole.OWNER);
        OrganizationMembership teacherMembership = member(organization, teacher, OrganizationRole.TEACHER);
        member(organization, student, OrganizationRole.STUDENT);
        Classroom classroom = classroom(organization, "A1", "a1");

        assignTeacher(owner, organization, classroom.getId(), teacher.user().getId())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.classRole").value("TEACHER"));
        assignTeacher(owner, organization, classroom.getId(), teacher.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_MEMBER_ALREADY_EXISTS"));
        assignTeacher(owner, organization, classroom.getId(), student.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("USER_NOT_ELIGIBLE_FOR_CLASS_ROLE"));
        assignTeacher(owner, organization, classroom.getId(), outsider.user().getId())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_ORGANIZATION_MEMBER"));

        classroom.archive();
        classroomRepository.saveAndFlush(classroom);
        Account secondTeacher = account("assign-second@example.com", "Second Teacher");
        member(organization, secondTeacher, OrganizationRole.TEACHER);
        assignTeacher(owner, organization, classroom.getId(), secondTeacher.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_ARCHIVED"));

        updateOrganizationRole(owner, organization, teacherMembership.getId(), "STUDENT")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_ASSIGNMENTS_EXIST"));
        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organization.getId(), teacherMembership.getId())
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_ASSIGNMENTS_EXIST"));

        mockMvc.perform(delete(classPath(organization, classroom.getId()) + "/teachers/{userId}",
                        teacher.user().getId()).header("Authorization", bearer(owner)))
                .andExpect(status().isNoContent());
        assertThat(membershipRepository.findById(teacherMembership.getId())).isPresent();
        updateOrganizationRole(owner, organization, teacherMembership.getId(), "STUDENT")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"));
    }

    @Test
    void assignedTeachersAndAdministratorsManageStudentsWithinTenant() throws Exception {
        Account owner = account("students-owner@example.com", "Owner");
        Account admin = account("students-admin@example.com", "Admin");
        Account assigned = account("students-assigned@example.com", "Assigned Teacher");
        Account unassigned = account("students-unassigned@example.com", "Unassigned Teacher");
        Account firstStudent = account("students-first@example.com", "First Student");
        Account secondStudent = account("students-second@example.com", "Second Student");
        Account outsider = account("students-outsider@example.com", "Outsider");
        Organization organization = organization("Students Center", "students-center");
        Organization otherOrganization = organization("Students Other", "students-other");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, admin, OrganizationRole.ADMIN);
        member(organization, assigned, OrganizationRole.TEACHER);
        member(organization, unassigned, OrganizationRole.TEACHER);
        member(organization, firstStudent, OrganizationRole.STUDENT);
        OrganizationMembership secondMembership = member(
                organization, secondStudent, OrganizationRole.STUDENT);
        member(otherOrganization, outsider, OrganizationRole.STUDENT);
        Classroom classroom = classroom(organization, "Students", "students");
        assignTeacher(owner, organization, classroom.getId(), assigned.user().getId())
                .andExpect(status().isCreated());

        addStudent(assigned, organization, classroom.getId(), firstStudent.user().getId())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.organizationRole").value("STUDENT"));
        addStudent(unassigned, organization, classroom.getId(), secondStudent.user().getId())
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));
        addStudent(admin, organization, classroom.getId(), secondStudent.user().getId())
                .andExpect(status().isCreated());
        addStudent(owner, organization, classroom.getId(), secondStudent.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_MEMBER_ALREADY_EXISTS"));
        addStudent(owner, organization, classroom.getId(), assigned.user().getId())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("USER_NOT_ELIGIBLE_FOR_CLASS_ROLE"));
        addStudent(owner, organization, classroom.getId(), outsider.user().getId())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_ORGANIZATION_MEMBER"));

        mockMvc.perform(delete(classPath(organization, classroom.getId()) + "/students/{userId}",
                        secondStudent.user().getId()).header("Authorization", bearer(assigned)))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete(classPath(organization, classroom.getId()) + "/students/{userId}",
                        secondStudent.user().getId()).header("Authorization", bearer(assigned)))
                .andExpect(status().isNoContent());
        assertThat(membershipRepository.findById(secondMembership.getId())).isPresent();
    }

    @Test
    void bulkStudentEnrollmentReportsEveryInputAndEnforcesLimit() throws Exception {
        Account owner = account("bulk-owner@example.com", "Owner");
        Account existing = account("bulk-existing@example.com", "Existing");
        Account newStudent = account("bulk-new@example.com", "New Student");
        Account teacher = account("bulk-teacher@example.com", "Teacher");
        Account outsider = account("bulk-outsider@example.com", "Outsider");
        Organization organization = organization("Bulk Center", "bulk-center");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, existing, OrganizationRole.STUDENT);
        member(organization, newStudent, OrganizationRole.STUDENT);
        member(organization, teacher, OrganizationRole.TEACHER);
        Classroom classroom = classroom(organization, "Bulk", "bulk");
        addStudent(owner, organization, classroom.getId(), existing.user().getId())
                .andExpect(status().isCreated());

        String body = "{\"userIds\":[\"%s\",\"%s\",\"%s\",\"%s\",\"%s\"]}".formatted(
                existing.user().getId(), newStudent.user().getId(), newStudent.user().getId(),
                teacher.user().getId(), outsider.user().getId());
        mockMvc.perform(post(classPath(organization, classroom.getId()) + "/students/bulk")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.added").value(1))
                .andExpect(jsonPath("$.alreadyMembers").value(2))
                .andExpect(jsonPath("$.invalidUsers").value(2));

        String tooManyIds = IntStream.range(0, 101)
                .mapToObj(ignored -> "\"" + newStudent.user().getId() + "\"")
                .reduce((left, right) -> left + "," + right)
                .orElseThrow();
        mockMvc.perform(post(classPath(organization, classroom.getId()) + "/students/bulk")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userIds\":[" + tooManyIds + "]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BULK_LIMIT_EXCEEDED"));
    }

    @Test
    void rosterAndDirectoriesArePagedSearchedRoleAwareAndTenantScoped() throws Exception {
        Account owner = account("directory-owner@example.com", "Owner");
        Account admin = account("directory-admin@example.com", "Admin");
        Account assigned = account("directory-assigned@example.com", "Assigned Teacher");
        Account unassigned = account("directory-unassigned@example.com", "Unassigned Teacher");
        Account alice = account("directory-alice@example.com", "Alice Student");
        Account bob = account("directory-bob@example.com", "Bob Student");
        Account otherStudent = account("directory-other@example.com", "Other Tenant Student");
        Organization organization = organization("Directory Center", "directory-center");
        Organization otherOrganization = organization("Hidden Center", "hidden-center");
        member(organization, owner, OrganizationRole.OWNER);
        member(organization, admin, OrganizationRole.ADMIN);
        member(organization, assigned, OrganizationRole.TEACHER);
        member(organization, unassigned, OrganizationRole.TEACHER);
        member(organization, alice, OrganizationRole.STUDENT);
        member(organization, bob, OrganizationRole.STUDENT);
        member(otherOrganization, otherStudent, OrganizationRole.STUDENT);
        Classroom classroom = classroom(organization, "Roster", "roster");
        assignTeacher(owner, organization, classroom.getId(), assigned.user().getId())
                .andExpect(status().isCreated());
        addStudent(owner, organization, classroom.getId(), alice.user().getId())
                .andExpect(status().isCreated());
        addStudent(owner, organization, classroom.getId(), bob.user().getId())
                .andExpect(status().isCreated());

        mockMvc.perform(get(classPath(organization, classroom.getId()) + "/members")
                        .header("Authorization", bearer(assigned)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3));
        mockMvc.perform(get(classPath(organization, classroom.getId()) + "/members")
                        .param("role", "STUDENT")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].classRole").value("STUDENT"));
        mockMvc.perform(get(classPath(organization, classroom.getId()) + "/members")
                        .header("Authorization", bearer(unassigned)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_ASSIGNED_TEACHER"));
        mockMvc.perform(get(classPath(organization, classroom.getId()) + "/members")
                        .header("Authorization", bearer(alice)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/organizations/{id}/students", organization.getId())
                        .param("query", "alice")
                        .header("Authorization", bearer(assigned)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].userId").value(alice.user().getId().toString()));
        mockMvc.perform(get("/api/v1/organizations/{id}/students", organization.getId())
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get("/api/v1/organizations/{id}/teachers", organization.getId())
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get("/api/v1/organizations/{id}/teachers", organization.getId())
                        .header("Authorization", bearer(assigned)))
                .andExpect(status().isForbidden());
    }

    @Test
    void myClassesReturnsCrossOrganizationAssignmentsWithoutImplicitAdminClasses() throws Exception {
        Account learner = account("mine@example.com", "Cross Role Learner");
        Account owner = account("mine-owner@example.com", "Owner");
        Account secondOwner = account("mine-owner2@example.com", "Second Owner");
        Organization teachingOrganization = organization("Teaching Center", "teaching-center");
        Organization learningOrganization = organization("Learning Center", "learning-center");
        member(teachingOrganization, owner, OrganizationRole.OWNER);
        OrganizationMembership teacherMembership = member(
                teachingOrganization, learner, OrganizationRole.TEACHER);
        member(learningOrganization, secondOwner, OrganizationRole.OWNER);
        OrganizationMembership studentMembership = member(
                learningOrganization, learner, OrganizationRole.STUDENT);
        Classroom teachingClass = classroom(teachingOrganization, "Teach A1", "teach-a1");
        Classroom learningClass = classroom(learningOrganization, "Learn B1", "learn-b1");
        classMemberRepository.saveAndFlush(new ClassMember(
                teachingOrganization, teachingClass, teacherMembership, ClassRole.TEACHER));
        classMemberRepository.saveAndFlush(new ClassMember(
                learningOrganization, learningClass, studentMembership, ClassRole.STUDENT));

        mockMvc.perform(get("/api/v1/users/me/classes").header("Authorization", bearer(learner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].classRole").value("STUDENT"))
                .andExpect(jsonPath("$[1].classRole").value("TEACHER"));
        mockMvc.perform(get("/api/v1/users/me/classes").header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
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

    private ResultActions createClass(
            Account actor,
            Organization organization,
            String name,
            String code,
            String description,
            String startDate,
            String endDate) throws Exception {
        String body = "{" +
                "\"name\":\"" + name + "\"" +
                property("code", code) +
                property("description", description) +
                property("startDate", startDate) +
                property("endDate", endDate) +
                "}";
        return mockMvc.perform(post("/api/v1/organizations/{id}/classes", organization.getId())
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions listClasses(Account actor, Organization organization, String statusValue)
            throws Exception {
        var request = get("/api/v1/organizations/{id}/classes", organization.getId())
                .header("Authorization", bearer(actor));
        if (statusValue != null) {
            request.param("status", statusValue);
        }
        return mockMvc.perform(request);
    }

    private ResultActions assignTeacher(
            Account actor,
            Organization organization,
            UUID classroomId,
            UUID userId) throws Exception {
        return mockMvc.perform(post(classPath(organization, classroomId) + "/teachers")
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":\"" + userId + "\"}"));
    }

    private ResultActions addStudent(
            Account actor,
            Organization organization,
            UUID classroomId,
            UUID userId) throws Exception {
        return mockMvc.perform(post(classPath(organization, classroomId) + "/students")
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":\"" + userId + "\"}"));
    }

    private ResultActions updateOrganizationRole(
            Account actor,
            Organization organization,
            UUID membershipId,
            String role) throws Exception {
        return mockMvc.perform(patch(
                        "/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organization.getId(),
                        membershipId)
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"" + role + "\"}"));
    }

    private static String classPath(Organization organization, UUID classroomId) {
        return "/api/v1/organizations/" + organization.getId() + "/classes/" + classroomId;
    }

    private static String bearer(Account account) {
        return "Bearer " + account.accessToken();
    }

    private static String property(String name, String value) {
        return value == null ? "" : ",\"" + name + "\":\"" + value + "\"";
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
