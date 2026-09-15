package com.evolve.platform.auth;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "refresh_tokens", uniqueConstraints = {
        @UniqueConstraint(name = "uk_refresh_tokens_token_hash", columnNames = "token_hash")
})
public class RefreshToken extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Column(name = "token_hash", nullable = false, length = 64, updatable = false)
    private String tokenHash;

    @Column(name = "family_id", nullable = false, updatable = false)
    private java.util.UUID familyId;

    @Column(name = "parent_token_id", updatable = false)
    private java.util.UUID parentTokenId;

    @Column(name = "replaced_by_token_id")
    private java.util.UUID replacedByTokenId;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "last_used_at")
    private Instant lastUsedAt;

    @Column(name = "user_agent", length = 512, updatable = false)
    private String userAgent;

    protected RefreshToken() {
    }

    public RefreshToken(
            User user,
            String tokenHash,
            java.util.UUID familyId,
            java.util.UUID parentTokenId,
            Instant expiresAt,
            String userAgent) {
        this.user = Objects.requireNonNull(user, "user is required");
        this.tokenHash = DomainValues.requiredText(tokenHash, "tokenHash");
        this.familyId = Objects.requireNonNull(familyId, "familyId is required");
        this.parentTokenId = parentTokenId;
        this.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt is required");
        this.userAgent = normalizeUserAgent(userAgent);
    }

    public boolean isExpiredAt(Instant instant) {
        return !expiresAt.isAfter(instant);
    }

    public boolean isRevoked() {
        return revokedAt != null;
    }

    public void consume(Instant instant, java.util.UUID replacementTokenId) {
        Instant consumedAt = Objects.requireNonNull(instant, "instant is required");
        lastUsedAt = consumedAt;
        revokedAt = consumedAt;
        replacedByTokenId = Objects.requireNonNull(replacementTokenId, "replacementTokenId is required");
    }

    public void revoke(Instant instant) {
        if (revokedAt == null) {
            revokedAt = Objects.requireNonNull(instant, "instant is required");
        }
    }

    private static String normalizeUserAgent(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return null;
        }
        String normalized = userAgent.trim();
        return normalized.length() <= 512 ? normalized : normalized.substring(0, 512);
    }

    public User getUser() {
        return user;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public java.util.UUID getFamilyId() {
        return familyId;
    }

    public java.util.UUID getParentTokenId() {
        return parentTokenId;
    }

    public java.util.UUID getReplacedByTokenId() {
        return replacedByTokenId;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public Instant getLastUsedAt() {
        return lastUsedAt;
    }

    public String getUserAgent() {
        return userAgent;
    }
}
