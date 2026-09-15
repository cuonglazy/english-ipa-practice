package com.evolve.platform.auth;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.UUID;

public record AuthenticatedUser(UUID userId, String email) {

    public static AuthenticatedUser from(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            throw new ApiException(ApiErrorCode.UNAUTHORIZED);
        }
        try {
            return new AuthenticatedUser(
                    UUID.fromString(jwt.getSubject()),
                    jwt.getClaimAsString("email"));
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.UNAUTHORIZED);
        }
    }
}
