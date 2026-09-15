package com.evolve.platform.attendance;

import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "attendance_sessions")
public class AttendanceSession extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_id", nullable = false, updatable = false)
    private Classroom classroom;

    @Column(name = "session_date", nullable = false, updatable = false)
    private LocalDate sessionDate;

    @Column(length = 160)
    private String title;

    @Column(length = 1000)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AttendanceSessionStatus status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by_user_id", nullable = false, updatable = false)
    private User createdBy;

    protected AttendanceSession() {
    }

    public AttendanceSession(
            Organization organization,
            Classroom classroom,
            LocalDate sessionDate,
            String title,
            String note,
            User createdBy) {
        this.organization = Objects.requireNonNull(organization, "organization is required");
        this.classroom = Objects.requireNonNull(classroom, "classroom is required");
        this.sessionDate = Objects.requireNonNull(sessionDate, "sessionDate is required");
        this.title = optionalText(title);
        this.note = optionalText(note);
        this.status = AttendanceSessionStatus.OPEN;
        this.createdBy = Objects.requireNonNull(createdBy, "createdBy is required");
        if (classroom.getOrganization() != organization
                && !Objects.equals(classroom.getOrganization().getId(), organization.getId())) {
            throw new IllegalArgumentException("classroom must belong to organization");
        }
    }

    public void finalizeSession() {
        status = AttendanceSessionStatus.FINALIZED;
    }

    public void reopen() {
        status = AttendanceSessionStatus.OPEN;
    }

    public boolean isFinalized() {
        return status == AttendanceSessionStatus.FINALIZED;
    }

    public Organization getOrganization() {
        return organization;
    }

    public Classroom getClassroom() {
        return classroom;
    }

    public LocalDate getSessionDate() {
        return sessionDate;
    }

    public String getTitle() {
        return title;
    }

    public String getNote() {
        return note;
    }

    public AttendanceSessionStatus getStatus() {
        return status;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    private static String optionalText(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
