package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.Organization;
import com.evolve.platform.organization.OrganizationStatus;

import java.time.Instant;
import java.util.UUID;

public record OrganizationResponse(
        UUID id,
        String name,
        String slug,
        String timezone,
        String countryCode,
        OrganizationStatus status,
        Instant createdAt,
        Instant updatedAt) {

    public static OrganizationResponse from(Organization organization) {
        return new OrganizationResponse(
                organization.getId(),
                organization.getName(),
                organization.getSlug(),
                organization.getTimezone(),
                organization.getCountryCode(),
                organization.getStatus(),
                organization.getCreatedAt(),
                organization.getUpdatedAt());
    }
}
