package com.evolve.platform.organization.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateOrganizationRequest(
        @NotBlank(message = "Organization name is required.")
        @Size(min = 2, max = 160, message = "Organization name must contain between 2 and 160 characters.")
        String name,

        @Size(max = 80, message = "Slug must contain at most 80 characters.")
        String slug,

        @Size(max = 64, message = "Timezone must contain at most 64 characters.")
        String timezone,

        @Pattern(regexp = "(?i)[a-z]{2}", message = "Country code must contain two letters.")
        String countryCode) {

    public CreateOrganizationRequest {
        name = trim(name);
        slug = trimToNull(slug);
        timezone = trimToNull(timezone);
        countryCode = trimToNull(countryCode);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }

    private static String trimToNull(String value) {
        String trimmed = trim(value);
        return trimmed == null || trimmed.isEmpty() ? null : trimmed;
    }
}
