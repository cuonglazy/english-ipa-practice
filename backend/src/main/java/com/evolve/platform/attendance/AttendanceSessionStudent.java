package com.evolve.platform.attendance;

import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassRole;
import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.user.User;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.Objects;

@Entity
@Table(name = "attendance_session_students", uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_attendance_session_students_session_user",
                columnNames = {"attendance_session_id", "student_user_id"})
})
public class AttendanceSessionStudent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_id", nullable = false, updatable = false)
    private Classroom classroom;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attendance_session_id", nullable = false, updatable = false)
    private AttendanceSession session;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_user_id", nullable = false, updatable = false)
    private User studentUser;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_membership_id", nullable = false, updatable = false)
    private OrganizationMembership studentMembership;

    protected AttendanceSessionStudent() {
    }

    public AttendanceSessionStudent(AttendanceSession session, ClassMember classMember) {
        this.session = Objects.requireNonNull(session, "session is required");
        Objects.requireNonNull(classMember, "classMember is required");
        if (classMember.getClassRole() != ClassRole.STUDENT) {
            throw new IllegalArgumentException("only students may be added to an attendance snapshot");
        }
        this.organization = session.getOrganization();
        this.classroom = session.getClassroom();
        this.studentMembership = classMember.getMembership();
        this.studentUser = studentMembership.getUser();
        if (!Objects.equals(classMember.getOrganization().getId(), organization.getId())
                || !Objects.equals(classMember.getClassroom().getId(), classroom.getId())) {
            throw new IllegalArgumentException("class member must belong to the attendance classroom");
        }
    }

    public Organization getOrganization() {
        return organization;
    }

    public Classroom getClassroom() {
        return classroom;
    }

    public AttendanceSession getSession() {
        return session;
    }

    public User getStudentUser() {
        return studentUser;
    }

    public OrganizationMembership getStudentMembership() {
        return studentMembership;
    }
}
