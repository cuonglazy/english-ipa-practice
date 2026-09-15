package com.evolve.platform.classroom;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.organization.Organization;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "classes", uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_classes_organization_code",
                columnNames = {"organization_id", "code"})
})
public class Classroom extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 40, updatable = false)
    private String code;

    @Column(length = 1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ClassroomStatus status;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    protected Classroom() {
    }

    public Classroom(Organization organization, String name, String code) {
        this(organization, name, code, null, null, null);
    }

    public Classroom(
            Organization organization,
            String name,
            String code,
            String description,
            LocalDate startDate,
            LocalDate endDate) {
        this.organization = Objects.requireNonNull(organization, "organization is required");
        this.name = DomainValues.requiredText(name, "name");
        this.code = DomainValues.normalizedKey(code, "code");
        this.description = optionalText(description);
        this.status = ClassroomStatus.ACTIVE;
        validateDates(startDate, endDate);
        this.startDate = startDate;
        this.endDate = endDate;
    }

    public void rename(String name) {
        this.name = DomainValues.requiredText(name, "name");
    }

    public void updateDetails(
            String name,
            String description,
            LocalDate startDate,
            LocalDate endDate) {
        validateDates(startDate, endDate);
        this.name = DomainValues.requiredText(name, "name");
        this.description = optionalText(description);
        this.startDate = startDate;
        this.endDate = endDate;
    }

    public void archive() {
        this.status = ClassroomStatus.ARCHIVED;
    }

    public boolean isArchived() {
        return status == ClassroomStatus.ARCHIVED;
    }

    public Organization getOrganization() {
        return organization;
    }

    public String getName() {
        return name;
    }

    public String getCode() {
        return code;
    }

    public String getDescription() {
        return description;
    }

    public ClassroomStatus getStatus() {
        return status;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    private static String optionalText(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static void validateDates(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("startDate must not be after endDate");
        }
    }
}
