package com.evolve.platform.classroom;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.Objects;

@Entity
@Table(name = "class_members", uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_class_members_class_membership",
                columnNames = {"class_id", "membership_id"})
})
public class ClassMember extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_id", nullable = false, updatable = false)
    private Classroom classroom;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false, updatable = false)
    private OrganizationMembership membership;

    @Enumerated(EnumType.STRING)
    @Column(name = "class_role", nullable = false, length = 20, updatable = false)
    private ClassRole classRole;

    protected ClassMember() {
    }

    public ClassMember(
            Organization organization,
            Classroom classroom,
            OrganizationMembership membership) {
        this(organization, classroom, membership, roleFrom(membership));
    }

    public ClassMember(
            Organization organization,
            Classroom classroom,
            OrganizationMembership membership,
            ClassRole classRole) {
        this.organization = Objects.requireNonNull(organization, "organization is required");
        this.classroom = Objects.requireNonNull(classroom, "classroom is required");
        this.membership = Objects.requireNonNull(membership, "membership is required");
        this.classRole = Objects.requireNonNull(classRole, "classRole is required");
        if (!membership.getRole().name().equals(classRole.name())) {
            throw new IllegalArgumentException("Organization role is incompatible with classroom role");
        }
    }

    public Organization getOrganization() {
        return organization;
    }

    public Classroom getClassroom() {
        return classroom;
    }

    public OrganizationMembership getMembership() {
        return membership;
    }

    public ClassRole getClassRole() {
        return classRole;
    }

    private static ClassRole roleFrom(OrganizationMembership membership) {
        OrganizationRole role = Objects.requireNonNull(membership, "membership is required").getRole();
        return switch (role) {
            case TEACHER -> ClassRole.TEACHER;
            case STUDENT -> ClassRole.STUDENT;
            default -> throw new IllegalArgumentException(
                    "OWNER and ADMIN do not require classroom membership");
        };
    }
}
