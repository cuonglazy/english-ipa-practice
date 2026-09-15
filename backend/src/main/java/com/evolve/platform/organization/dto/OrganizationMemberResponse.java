package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;
import com.evolve.platform.user.User;

import java.time.Instant;
import java.util.UUID;

public record OrganizationMemberResponse(
        UUID membershipId,
        UUID userId,
        String displayName,
        String email,
        OrganizationRole role,
        Instant joinedAt) {

    public static OrganizationMemberResponse from(OrganizationMembership membership) {
        User user = membership.getUser();
        return new OrganizationMemberResponse(
                membership.getId(),
                user.getId(),
                user.getDisplayName(),
                user.getEmail(),
                membership.getRole(),
                membership.getCreatedAt());
    }
}
