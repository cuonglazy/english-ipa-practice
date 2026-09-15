package com.evolve.platform.organization.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateOrganizationRequest(
        @Size(min = 2, max = 160, message = "Organization name must contain between 2 and 160 characters.")
        String name,

        @Size(min = 1, max = 64, message = "Timezone must contain between 1 and 64 characters.")
        String timezone,

        @Pattern(regexp = "(?i)[a-z]{2}|", message = "Country code must be blank or contain two letters.")
        String countryCode) {

    public UpdateOrganizationRequest {
        name = trim(name);
        timezone = trim(timezone);
        countryCode = trim(countryCode);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
