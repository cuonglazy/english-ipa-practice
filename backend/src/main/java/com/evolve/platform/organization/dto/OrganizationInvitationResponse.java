package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.OrganizationInvitation;
import com.evolve.platform.organization.OrganizationRole;

import java.time.Instant;
import java.util.UUID;

public record OrganizationInvitationResponse(
        UUID id,
        UUID organizationId,
        String email,
        OrganizationRole role,
        Instant expiresAt,
        Instant acceptedAt,
        Instant revokedAt,
        UUID invitedByUserId,
        Instant createdAt) {

    public static OrganizationInvitationResponse from(OrganizationInvitation invitation) {
        return new OrganizationInvitationResponse(
                invitation.getId(),
                invitation.getOrganization().getId(),
                invitation.getEmail(),
                invitation.getRole(),
                invitation.getExpiresAt(),
                invitation.getAcceptedAt(),
                invitation.getRevokedAt(),
                invitation.getInvitedBy().getId(),
                invitation.getCreatedAt());
    }
}
