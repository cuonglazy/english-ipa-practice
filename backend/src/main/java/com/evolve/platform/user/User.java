package com.evolve.platform.user;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.common.DomainValues;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "users", uniqueConstraints = {
        @UniqueConstraint(name = "uk_users_email", columnNames = "email")
})
public class User extends BaseEntity {

    public static final String PASSWORD_RESET_REQUIRED_HASH = "!PASSWORD_RESET_REQUIRED!";

    @Column(nullable = false, length = 320)
    private String email;

    @Column(name = "display_name", nullable = false, length = 120)
    private String displayName;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    protected User() {
    }

    public User(String email, String displayName, String passwordHash) {
        this.email = DomainValues.normalizedKey(email, "email");
        this.displayName = DomainValues.requiredText(displayName, "displayName");
        this.passwordHash = DomainValues.requiredText(passwordHash, "passwordHash");
    }

    public void rename(String displayName) {
        this.displayName = DomainValues.requiredText(displayName, "displayName");
    }

    public String getEmail() {
        return email;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void changePasswordHash(String passwordHash) {
        this.passwordHash = DomainValues.requiredText(passwordHash, "passwordHash");
    }

    public void verifyEmail(Instant verifiedAt) {
        if (!emailVerified) {
            emailVerified = true;
            emailVerifiedAt = Objects.requireNonNull(verifiedAt, "verifiedAt is required");
        }
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public Instant getEmailVerifiedAt() {
        return emailVerifiedAt;
    }
}
