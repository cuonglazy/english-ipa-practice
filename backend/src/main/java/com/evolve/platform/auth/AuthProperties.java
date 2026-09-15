package com.evolve.platform.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "evolve.auth")
public record AuthProperties(
        String jwtSecret,
        Duration accessTtl,
        Duration refreshTtl,
        Duration emailVerificationTtl,
        Duration passwordResetTtl,
        Duration invitationTtl,
        List<String> corsAllowedOrigins) {

    public AuthProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT secret must contain at least 32 UTF-8 bytes");
        }
        requirePositive(accessTtl, "accessTtl");
        requirePositive(refreshTtl, "refreshTtl");
        requirePositive(emailVerificationTtl, "emailVerificationTtl");
        requirePositive(passwordResetTtl, "passwordResetTtl");
        requirePositive(invitationTtl, "invitationTtl");
        if (corsAllowedOrigins == null || corsAllowedOrigins.isEmpty()) {
            throw new IllegalArgumentException("At least one CORS origin is required");
        }
        corsAllowedOrigins = corsAllowedOrigins.stream()
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .peek(origin -> {
                    if (origin.contains("*")) {
                        throw new IllegalArgumentException("Wildcard CORS origins are not allowed");
                    }
                })
                .distinct()
                .toList();
        if (corsAllowedOrigins.isEmpty()) {
            throw new IllegalArgumentException("At least one CORS origin is required");
        }
    }

    private static void requirePositive(Duration duration, String fieldName) {
        if (duration == null || duration.isZero() || duration.isNegative()) {
            throw new IllegalArgumentException(fieldName + " must be positive");
        }
    }
}
