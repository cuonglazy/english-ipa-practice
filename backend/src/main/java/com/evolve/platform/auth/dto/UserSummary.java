package com.evolve.platform.auth.dto;

import com.evolve.platform.user.User;

import java.util.UUID;

public record UserSummary(UUID id, String email, String displayName, boolean emailVerified) {

    public static UserSummary from(User user) {
        return new UserSummary(user.getId(), user.getEmail(), user.getDisplayName(), user.isEmailVerified());
    }
}
