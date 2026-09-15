package com.evolve.platform.organization;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "organization_invitations")
public class OrganizationInvitation extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, updatable = false)
    private Organization organization;

    @Column(nullable = false, length = 320, updatable = false)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, updatable = false)
    private OrganizationRole role;

    @Column(name = "token_hash", nullable = false, length = 64, updatable = false, unique = true)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invited_by_user_id", nullable = false, updatable = false)
    private User invitedBy;

    protected OrganizationInvitation() {
    }

    public OrganizationInvitation(
            Organization organization,
            String email,
            OrganizationRole role,
            String tokenHash,
            Instant expiresAt,
            User invitedBy) {
        this.organization = Objects.requireNonNull(organization, "organization is required");
        this.email = DomainValues.normalizedKey(email, "email");
        if (role == OrganizationRole.OWNER) {
            throw new IllegalArgumentException("OWNER cannot be invited");
        }
        this.role = Objects.requireNonNull(role, "role is required");
        this.tokenHash = DomainValues.requiredText(tokenHash, "tokenHash");
        this.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt is required");
        this.invitedBy = Objects.requireNonNull(invitedBy, "invitedBy is required");
    }

    public boolean isExpiredAt(Instant instant) {
        return !expiresAt.isAfter(instant);
    }

    public boolean isAccepted() {
        return acceptedAt != null;
    }

    public boolean isRevoked() {
        return revokedAt != null;
    }

    public void accept(Instant instant) {
        acceptedAt = Objects.requireNonNull(instant, "instant is required");
    }

    public void revoke(Instant instant) {
        if (revokedAt == null && acceptedAt == null) {
            revokedAt = Objects.requireNonNull(instant, "instant is required");
        }
    }

    public Organization getOrganization() {
        return organization;
    }

    public String getEmail() {
        return email;
    }

    public OrganizationRole getRole() {
        return role;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getAcceptedAt() {
        return acceptedAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public User getInvitedBy() {
        return invitedBy;
    }
}
