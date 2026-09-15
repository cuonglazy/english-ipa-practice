package com.evolve.platform.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EmailAddressRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be valid.")
        @Size(max = 320, message = "Email must contain at most 320 characters.")
        String email) {

    public EmailAddressRequest {
        email = email == null ? null : email.trim();
    }
}
