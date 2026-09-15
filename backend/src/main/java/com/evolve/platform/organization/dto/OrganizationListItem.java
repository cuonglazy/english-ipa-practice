package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;
import com.evolve.platform.organization.OrganizationStatus;

import java.util.UUID;

public record OrganizationListItem(
        UUID id,
        String name,
        String slug,
        OrganizationRole role,
        OrganizationStatus status) {

    public static OrganizationListItem from(OrganizationMembership membership) {
        Organization organization = membership.getOrganization();
        return new OrganizationListItem(
                organization.getId(),
                organization.getName(),
                organization.getSlug(),
                membership.getRole(),
                organization.getStatus());
    }
}
