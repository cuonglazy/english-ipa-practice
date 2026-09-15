package com.evolve.platform;

import com.evolve.platform.attendance.AttendanceRecord;
import com.evolve.platform.attendance.AttendanceRecordRepository;
import com.evolve.platform.attendance.AttendanceSession;
import com.evolve.platform.attendance.AttendanceSessionRepository;
import com.evolve.platform.attendance.AttendanceSessionStudent;
import com.evolve.platform.attendance.AttendanceSessionStudentRepository;
import com.evolve.platform.attendance.AttendanceStatus;
import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassMemberRepository;
import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomRepository;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRepository;
import com.evolve.platform.organization.OrganizationRole;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EvolvePlatformApplicationTests {

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationMembershipRepository membershipRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private ClassMemberRepository classMemberRepository;

    @Autowired
    private AttendanceSessionRepository attendanceSessionRepository;

    @Autowired
    private AttendanceRecordRepository attendanceRecordRepository;

    @Autowired
    private AttendanceSessionStudentRepository attendanceSessionStudentRepository;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void contextLoads() {
        assertThat(organizationRepository).isNotNull();
        assertThat(membershipRepository).isNotNull();
    }

    @Test
    @Transactional
    void persistsOrganizationWithNormalizedSlug() {
        Organization saved = organizationRepository.saveAndFlush(
                new Organization("EVOLVE English Center", "  Evolve-HCM  "));

        assertThat(saved.getId()).isNotNull();
        assertThat(saved.getCreatedAt()).isNotNull();
        assertThat(saved.getUpdatedAt()).isNotNull();
        assertThat(organizationRepository.findBySlug("evolve-hcm"))
                .hasValueSatisfying(organization ->
                        assertThat(organization.getName()).isEqualTo("EVOLVE English Center"));
    }

    @Test
    @Transactional
    void membershipIsUniquePerOrganizationAndUserCanJoinMultipleOrganizations() {
        Organization firstOrganization = organizationRepository.save(
                new Organization("EVOLVE District 1", "evolve-d1"));
        Organization secondOrganization = organizationRepository.save(
                new Organization("EVOLVE District 3", "evolve-d3"));
        User user = userRepository.save(new User(
                " Teacher@Example.com ",
                "Ms. Linh",
                "!TEST_CREDENTIALS_DISABLED!"));

        membershipRepository.saveAndFlush(new OrganizationMembership(
                firstOrganization,
                user,
                OrganizationRole.TEACHER));
        membershipRepository.saveAndFlush(new OrganizationMembership(
                secondOrganization,
                user,
                OrganizationRole.ADMIN));

        assertThat(membershipRepository.existsByOrganization_IdAndUser_Id(
                firstOrganization.getId(),
                user.getId())).isTrue();
        assertThat(membershipRepository.existsByOrganization_IdAndUser_Id(
                secondOrganization.getId(),
                user.getId())).isTrue();

        assertThatThrownBy(() -> membershipRepository.saveAndFlush(new OrganizationMembership(
                firstOrganization,
                user,
                OrganizationRole.STUDENT)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @Transactional
    void persistsClassAndAttendanceThroughOrganizationScopedRepositories() {
        Organization organization = organizationRepository.save(
                new Organization("EVOLVE Da Nang", "evolve-danang"));
        User student = userRepository.save(new User(
                "student@example.com",
                "Minh Anh",
                "!TEST_CREDENTIALS_DISABLED!"));
        OrganizationMembership membership = membershipRepository.save(new OrganizationMembership(
                organization,
                student,
                OrganizationRole.STUDENT));
        Classroom classroom = classroomRepository.save(new Classroom(
                organization,
                "English Foundation A1",
                "A1-01"));
        ClassMember classMember = classMemberRepository.save(
                new ClassMember(organization, classroom, membership));

        Instant markedAt = Instant.parse("2026-09-10T02:00:00Z");
        AttendanceSession session = attendanceSessionRepository.save(new AttendanceSession(
                organization,
                classroom,
                java.time.LocalDate.of(2026, 9, 10),
                "Foundation attendance",
                null,
                student));
        AttendanceSessionStudent snapshotStudent = attendanceSessionStudentRepository.save(
                new AttendanceSessionStudent(session, classMember));
        AttendanceRecord record = attendanceRecordRepository.saveAndFlush(new AttendanceRecord(
                snapshotStudent,
                AttendanceStatus.PRESENT,
                markedAt,
                student,
                null));

        assertThat(classMemberRepository.findAllByOrganization_IdAndClassroom_Id(
                organization.getId(),
                classroom.getId())).hasSize(1);
        assertThat(attendanceRecordRepository
                .findByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_Id(
                        organization.getId(),
                        classroom.getId(),
                        session.getId(),
                        student.getId()))
                .contains(record);
    }

    @Test
    void exposesOnlyPublicHealthCheck() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/env"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(get("/api/not-implemented"))
                .andExpect(status().isUnauthorized());
    }
}
