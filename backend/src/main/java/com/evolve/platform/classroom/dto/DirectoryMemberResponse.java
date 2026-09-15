package com.evolve.platform.classroom.dto;

import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;

import java.util.UUID;

public record DirectoryMemberResponse(
        UUID membershipId,
        UUID userId,
        String displayName,
        String email,
        OrganizationRole organizationRole) {

    public static DirectoryMemberResponse from(OrganizationMembership membership) {
        return new DirectoryMemberResponse(
                membership.getId(),
                membership.getUser().getId(),
                membership.getUser().getDisplayName(),
                membership.getUser().getEmail(),
                membership.getRole());
    }
}
