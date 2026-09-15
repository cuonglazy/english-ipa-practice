package com.evolve.platform.organization;

import com.evolve.platform.auth.OpaqueTokenCodec;
import com.evolve.platform.auth.delivery.InMemoryEmailDeliveryService;
import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomRepository;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import com.evolve.platform.support.MutableClock;
import com.evolve.platform.support.TestClockConfiguration;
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

import java.time.Duration;
import java.util.List;
import java.util.UUID;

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
class OrganizationApiIntegrationTests {

    private static final String PASSWORD = "StrongPass123!";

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
    private OrganizationInvitationRepository invitationRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private OpaqueTokenCodec tokenCodec;

    @Autowired
    private InMemoryEmailDeliveryService emailDeliveryService;

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        emailDeliveryService.clear();
        clock.reset();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
        emailDeliveryService.clear();
        clock.reset();
    }

    @Test
    void verifiedUserCreatesOrganizationAndUnverifiedUserIsBlocked() throws Exception {
        Account unverified = account("unverified@example.com", "Unverified", false);
        createOrganization(unverified.accessToken(), "Blocked Center", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        Account owner = account("owner@example.com", "Owner", true);
        MvcResult created = createOrganization(owner.accessToken(), "Trung tâm Hà Nội", null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("trung-tam-ha-noi"))
                .andExpect(jsonPath("$.timezone").value("Asia/Ho_Chi_Minh"))
                .andExpect(jsonPath("$.countryCode").value("VN"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn();
        UUID organizationId = UUID.fromString(read(created, "$.id"));

        assertThat(membershipRepository.findByOrganization_IdAndUser_Id(
                organizationId,
                owner.user().getId()))
                .hasValueSatisfying(membership -> assertThat(membership.getRole())
                        .isEqualTo(OrganizationRole.OWNER));

        createOrganization(owner.accessToken(), "Another Name", "trung-tam-ha-noi")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORGANIZATION_SLUG_EXISTS"));
    }

    @Test
    void listAndDetailAreMembershipScoped() throws Exception {
        Account firstOwner = account("first-owner@example.com", "First Owner", true);
        Account secondOwner = account("second-owner@example.com", "Second Owner", true);
        UUID firstId = organizationId(createOrganization(
                firstOwner.accessToken(), "First Center", "first-center").andReturn());
        UUID secondId = organizationId(createOrganization(
                secondOwner.accessToken(), "Second Center", "second-center").andReturn());

        mockMvc.perform(get("/api/v1/organizations").header("Authorization", bearer(firstOwner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(firstId.toString()))
                .andExpect(jsonPath("$[0].role").value("OWNER"));

        mockMvc.perform(get("/api/v1/organizations/{id}", firstId)
                        .header("Authorization", bearer(firstOwner)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/organizations/{id}", secondId)
                        .header("Authorization", bearer(firstOwner)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void onlyOwnersAndAdminsCanUpdateOrganization() throws Exception {
        Account owner = account("update-owner@example.com", "Owner", true);
        Account admin = account("update-admin@example.com", "Admin", false);
        Account teacher = account("update-teacher@example.com", "Teacher", false);
        Account student = account("update-student@example.com", "Student", false);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "Update Center", "update-center").andReturn());
        Organization organization = organizationRepository.findById(organizationId).orElseThrow();
        addMember(organization, admin.user(), OrganizationRole.ADMIN);
        addMember(organization, teacher.user(), OrganizationRole.TEACHER);
        addMember(organization, student.user(), OrganizationRole.STUDENT);

        updateOrganization(owner, organizationId, "Owner Renamed", "Asia/Bangkok", "TH")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Owner Renamed"));
        updateOrganization(admin, organizationId, "Admin Renamed", "UTC", "VN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Admin Renamed"));
        updateOrganization(teacher, organizationId, "Nope", "UTC", "VN")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORGANIZATION_ROLE"));
        updateOrganization(student, organizationId, "Nope", "UTC", "VN")
                .andExpect(status().isForbidden());
    }

    @Test
    void invitationPermissionsAndStorageAreSafe() throws Exception {
        Account owner = account("invite-owner@example.com", "Owner", true);
        Account admin = account("invite-admin@example.com", "Admin", false);
        Account teacher = account("invite-teacher@example.com", "Teacher", false);
        Account student = account("invite-student@example.com", "Student", false);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "Invite Center", "invite-center").andReturn());
        Organization organization = organizationRepository.findById(organizationId).orElseThrow();
        addMember(organization, admin.user(), OrganizationRole.ADMIN);
        addMember(organization, teacher.user(), OrganizationRole.TEACHER);
        addMember(organization, student.user(), OrganizationRole.STUDENT);

        invite(owner, organizationId, "new-teacher@example.com", "TEACHER")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.tokenHash").doesNotExist());
        String rawToken = emailDeliveryService
                .latestOrganizationInvitation("new-teacher@example.com").rawToken();
        assertThat(invitationRepository.findAll())
                .singleElement()
                .satisfies(invitation -> assertThat(invitation.getTokenHash())
                        .isEqualTo(tokenCodec.hash(rawToken))
                        .isNotEqualTo(rawToken));

        invite(admin, organizationId, "new-admin@example.com", "ADMIN")
                .andExpect(status().isCreated());
        invite(teacher, organizationId, "blocked@example.com", "STUDENT")
                .andExpect(status().isForbidden());
        invite(student, organizationId, "blocked2@example.com", "STUDENT")
                .andExpect(status().isForbidden());
        invite(admin, organizationId, "owner-role@example.com", "OWNER")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORGANIZATION_ROLE"));

        mockMvc.perform(get("/api/v1/organizations/{id}/invitations", organizationId)
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void invitationAcceptanceChecksEmailAndPreventsReuse() throws Exception {
        Account owner = account("accept-owner@example.com", "Owner", true);
        Account invited = account("invited@example.com", "Invited", false);
        Account wrong = account("wrong@example.com", "Wrong", false);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "Accept Center", "accept-center").andReturn());
        invite(owner, organizationId, "INVITED@example.com", "TEACHER").andExpect(status().isCreated());
        String token = emailDeliveryService.latestOrganizationInvitation("invited@example.com").rawToken();

        acceptInvitation(wrong, token)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INVITATION_EMAIL_MISMATCH"));
        acceptInvitation(invited, token)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("TEACHER"));
        acceptInvitation(invited, token)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVITATION_ALREADY_ACCEPTED"));
        assertThat(membershipRepository.findByOrganization_IdAndUser_Id(
                organizationId,
                invited.user().getId())).isPresent();
    }

    @Test
    void expiredRevokedAndDuplicateMembershipInvitationsAreRejected() throws Exception {
        Account owner = account("state-owner@example.com", "Owner", true);
        Account expired = account("expired-invite@example.com", "Expired", false);
        Account revoked = account("revoked-invite@example.com", "Revoked", false);
        Account duplicate = account("duplicate@example.com", "Duplicate", false);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "State Center", "state-center").andReturn());
        Organization organization = organizationRepository.findById(organizationId).orElseThrow();

        invite(owner, organizationId, expired.user().getEmail(), "STUDENT").andExpect(status().isCreated());
        String expiredToken = emailDeliveryService.latestOrganizationInvitation(expired.user().getEmail()).rawToken();
        clock.advance(Duration.ofDays(8));
        acceptInvitation(expired, expiredToken)
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("INVITATION_EXPIRED"));

        MvcResult revokedInvite = invite(owner, organizationId, revoked.user().getEmail(), "STUDENT")
                .andExpect(status().isCreated())
                .andReturn();
        UUID invitationId = UUID.fromString(read(revokedInvite, "$.id"));
        String revokedToken = emailDeliveryService.latestOrganizationInvitation(revoked.user().getEmail()).rawToken();
        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/invitations/{invitationId}",
                        organizationId,
                        invitationId).header("Authorization", bearer(owner)))
                .andExpect(status().isNoContent());
        acceptInvitation(revoked, revokedToken)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVITATION_INVALID"));

        invite(owner, organizationId, duplicate.user().getEmail(), "STUDENT").andExpect(status().isCreated());
        String duplicateToken = emailDeliveryService
                .latestOrganizationInvitation(duplicate.user().getEmail()).rawToken();
        addMember(organization, duplicate.user(), OrganizationRole.STUDENT);
        acceptInvitation(duplicate, duplicateToken)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MEMBERSHIP_ALREADY_EXISTS"));
    }

    @Test
    void memberRoleAndRemovalRulesProtectOwnersAndTenantBoundary() throws Exception {
        Account owner = account("member-owner@example.com", "Owner", true);
        Account admin = account("member-admin@example.com", "Admin", false);
        Account teacher = account("member-teacher@example.com", "Teacher", false);
        Account student = account("member-student@example.com", "Student", false);
        Account otherOwner = account("member-other-owner@example.com", "Other Owner", true);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "Member Center", "member-center").andReturn());
        UUID otherOrganizationId = organizationId(createOrganization(
                otherOwner.accessToken(), "Other Member Center", "other-member-center").andReturn());
        Organization organization = organizationRepository.findById(organizationId).orElseThrow();
        OrganizationMembership ownerMembership = membershipRepository
                .findByOrganization_IdAndUser_Id(organizationId, owner.user().getId()).orElseThrow();
        OrganizationMembership adminMembership = addMember(organization, admin.user(), OrganizationRole.ADMIN);
        OrganizationMembership teacherMembership = addMember(organization, teacher.user(), OrganizationRole.TEACHER);
        OrganizationMembership studentMembership = addMember(organization, student.user(), OrganizationRole.STUDENT);
        OrganizationMembership crossTenantMembership = membershipRepository
                .findByOrganization_IdAndUser_Id(otherOrganizationId, otherOwner.user().getId()).orElseThrow();

        updateMember(admin, organizationId, ownerMembership.getId(), "STUDENT")
                .andExpect(status().isForbidden());
        updateMember(student, organizationId, adminMembership.getId(), "TEACHER")
                .andExpect(status().isForbidden());
        updateMember(admin, organizationId, teacherMembership.getId(), "STUDENT")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"));
        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organizationId,
                        teacherMembership.getId()).header("Authorization", bearer(admin)))
                .andExpect(status().isNoContent());
        updateMember(owner, organizationId, studentMembership.getId(), "OWNER")
                .andExpect(status().isOk());
        updateMember(owner, organizationId, ownerMembership.getId(), "ADMIN")
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organizationId,
                        adminMembership.getId()).header("Authorization", bearer(student)))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organizationId,
                        crossTenantMembership.getId()).header("Authorization", bearer(student)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("MEMBERSHIP_NOT_FOUND"));

        UUID remainingOwnerId = studentMembership.getId();
        updateMember(student, organizationId, remainingOwnerId, "STUDENT")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LAST_OWNER_PROTECTED"));
    }

    @Test
    void adminSummaryUsesTenantScopedDatabaseCounts() throws Exception {
        Account owner = account("summary-owner@example.com", "Owner", true);
        Account admin = account("summary-admin@example.com", "Admin", false);
        Account teacher = account("summary-teacher@example.com", "Teacher", false);
        Account firstStudent = account("summary-student1@example.com", "Student One", false);
        Account secondStudent = account("summary-student2@example.com", "Student Two", false);
        UUID organizationId = organizationId(createOrganization(
                owner.accessToken(), "Summary Center", "summary-center").andReturn());
        Organization organization = organizationRepository.findById(organizationId).orElseThrow();
        addMember(organization, admin.user(), OrganizationRole.ADMIN);
        addMember(organization, teacher.user(), OrganizationRole.TEACHER);
        addMember(organization, firstStudent.user(), OrganizationRole.STUDENT);
        addMember(organization, secondStudent.user(), OrganizationRole.STUDENT);
        classroomRepository.save(new Classroom(organization, "A1", "a1"));
        classroomRepository.save(new Classroom(organization, "A2", "a2"));

        mockMvc.perform(get("/api/v1/organizations/{id}/admin/summary", organizationId)
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teachers").value(1))
                .andExpect(jsonPath("$.students").value(2))
                .andExpect(jsonPath("$.admins").value(2))
                .andExpect(jsonPath("$.classes").value(2))
                .andExpect(jsonPath("$.activeMembers").value(5));
        mockMvc.perform(get("/api/v1/organizations/{id}/admin/summary", organizationId)
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isForbidden());
    }

    private Account account(String email, String displayName, boolean verified) throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s","displayName":"%s"}
                                """.formatted(email, PASSWORD, displayName)))
                .andExpect(status().isCreated());
        if (verified) {
            mockMvc.perform(post("/api/v1/auth/email-verification/request")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"email":"%s"}
                                    """.formatted(email)))
                    .andExpect(status().isAccepted());
            String verificationToken = emailDeliveryService.latestEmailVerification(email).rawToken();
            mockMvc.perform(post("/api/v1/auth/email-verification/confirm")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"token":"%s"}
                                    """.formatted(verificationToken)))
                    .andExpect(status().isNoContent());
        }
        MvcResult login = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, PASSWORD)))
                .andExpect(status().isOk())
                .andReturn();
        return new Account(
                userRepository.findByEmail(email).orElseThrow(),
                read(login, "$.accessToken"));
    }

    private ResultActions createOrganization(String accessToken, String name, String slug) throws Exception {
        String slugProperty = slug == null ? "" : ",\"slug\":\"" + slug + "\"";
        return mockMvc.perform(post("/api/v1/organizations")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"%s","timezone":"Asia/Ho_Chi_Minh","countryCode":"vn"%s}
                        """.formatted(name, slugProperty)));
    }

    private ResultActions updateOrganization(
            Account actor,
            UUID organizationId,
            String name,
            String timezone,
            String countryCode) throws Exception {
        return mockMvc.perform(patch("/api/v1/organizations/{id}", organizationId)
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"%s","timezone":"%s","countryCode":"%s"}
                        """.formatted(name, timezone, countryCode)));
    }

    private ResultActions invite(Account actor, UUID organizationId, String email, String role) throws Exception {
        return mockMvc.perform(post("/api/v1/organizations/{id}/invitations", organizationId)
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","role":"%s"}
                        """.formatted(email, role)));
    }

    private ResultActions acceptInvitation(Account actor, String token) throws Exception {
        return mockMvc.perform(post("/api/v1/organization-invitations/accept")
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"token":"%s"}
                        """.formatted(token)));
    }

    private ResultActions updateMember(
            Account actor,
            UUID organizationId,
            UUID membershipId,
            String role) throws Exception {
        return mockMvc.perform(patch("/api/v1/organizations/{organizationId}/members/{membershipId}",
                        organizationId,
                        membershipId)
                .header("Authorization", bearer(actor))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"role":"%s"}
                        """.formatted(role)));
    }

    private OrganizationMembership addMember(
            Organization organization,
            User user,
            OrganizationRole role) {
        return membershipRepository.saveAndFlush(new OrganizationMembership(organization, user, role));
    }

    private static UUID organizationId(MvcResult result) throws Exception {
        return UUID.fromString(read(result, "$.id"));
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
