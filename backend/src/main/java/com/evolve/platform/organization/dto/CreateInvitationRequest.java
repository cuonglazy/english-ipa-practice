package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.OrganizationRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateInvitationRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be valid.")
        @Size(max = 320, message = "Email must contain at most 320 characters.")
        String email,

        @NotNull(message = "Role is required.")
        OrganizationRole role) {

    public CreateInvitationRequest {
        email = email == null ? null : email.trim();
    }
}
