package com.evolve.platform.attendance;

import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "attendance_records", uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_attendance_records_session_student",
                columnNames = {"attendance_session_id", "student_membership_id"}),
        @UniqueConstraint(
                name = "uk_attendance_records_session_snapshot",
                columnNames = {"attendance_session_id", "attendance_session_student_id"})
})
public class AttendanceRecord extends BaseEntity {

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
    @JoinColumn(name = "attendance_session_student_id", nullable = false, updatable = false)
    private AttendanceSessionStudent snapshotStudent;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_membership_id", nullable = false, updatable = false)
    private OrganizationMembership studentMembership;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AttendanceStatus status;

    @Column(name = "marked_at", nullable = false)
    private Instant markedAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "marked_by_user_id", nullable = false)
    private User markedBy;

    @Column(length = 500)
    private String note;

    protected AttendanceRecord() {
    }

    public AttendanceRecord(
            AttendanceSessionStudent snapshotStudent,
            AttendanceStatus status,
            Instant markedAt,
            User markedBy,
            String note) {
        this.snapshotStudent = Objects.requireNonNull(snapshotStudent, "snapshotStudent is required");
        this.organization = snapshotStudent.getOrganization();
        this.classroom = snapshotStudent.getClassroom();
        this.session = snapshotStudent.getSession();
        this.studentMembership = snapshotStudent.getStudentMembership();
        update(status, markedAt, markedBy, note);
    }

    public void update(
            AttendanceStatus status,
            Instant markedAt,
            User markedBy,
            String note) {
        this.status = Objects.requireNonNull(status, "status is required");
        this.markedAt = Objects.requireNonNull(markedAt, "markedAt is required");
        this.markedBy = Objects.requireNonNull(markedBy, "markedBy is required");
        this.note = normalizeNote(note);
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

    public AttendanceSessionStudent getSnapshotStudent() {
        return snapshotStudent;
    }

    public OrganizationMembership getStudentMembership() {
        return studentMembership;
    }

    public AttendanceStatus getStatus() {
        return status;
    }

    public Instant getMarkedAt() {
        return markedAt;
    }

    public User getMarkedBy() {
        return markedBy;
    }

    public String getNote() {
        return note;
    }

    private static String normalizeNote(String note) {
        if (note == null || note.isBlank()) {
            return null;
        }
        return note.trim();
    }
}
