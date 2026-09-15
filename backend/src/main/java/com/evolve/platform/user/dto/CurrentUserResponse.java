package com.evolve.platform.user.dto;

import com.evolve.platform.user.User;

import java.util.List;
import java.util.UUID;

public record CurrentUserResponse(
        UUID id,
        String email,
        String displayName,
        boolean emailVerified,
        List<MembershipSummary> organizationMemberships) {

    public static CurrentUserResponse from(User user, List<MembershipSummary> memberships) {
        return new CurrentUserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.isEmailVerified(),
                List.copyOf(memberships));
    }
}
