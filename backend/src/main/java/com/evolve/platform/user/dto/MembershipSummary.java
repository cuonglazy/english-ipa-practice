package com.evolve.platform.user.dto;

import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;

import java.util.UUID;

public record MembershipSummary(
        UUID organizationId,
        String organizationName,
        OrganizationRole role) {

    public static MembershipSummary from(OrganizationMembership membership) {
        return new MembershipSummary(
                membership.getOrganization().getId(),
                membership.getOrganization().getName(),
                membership.getRole());
    }
}
