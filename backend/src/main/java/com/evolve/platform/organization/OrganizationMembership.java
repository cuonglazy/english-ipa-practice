package com.evolve.platform.organization;

import com.evolve.platform.common.BaseEntity;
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

import java.util.Objects;

@Entity
@Table(name = "organization_memberships", uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_organization_memberships_organization_user",
                columnNames = {"organization_id", "user_id"})
})
public class OrganizationMembership extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrganizationRole role;

    protected OrganizationMembership() {
    }

    public OrganizationMembership(Organization organization, User user, OrganizationRole role) {
        this.organization = Objects.requireNonNull(organization, "organization is required");
        this.user = Objects.requireNonNull(user, "user is required");
        this.role = Objects.requireNonNull(role, "role is required");
    }

    public void changeRole(OrganizationRole role) {
        this.role = Objects.requireNonNull(role, "role is required");
    }

    public Organization getOrganization() {
        return organization;
    }

    public User getUser() {
        return user;
    }

    public OrganizationRole getRole() {
        return role;
    }
}
