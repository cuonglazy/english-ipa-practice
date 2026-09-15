package com.evolve.platform.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be valid.")
        @Size(max = 320, message = "Email must contain at most 320 characters.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 10, max = 72, message = "Password must contain between 10 and 72 characters.")
        String password,

        @NotBlank(message = "Display name is required.")
        @Size(min = 2, max = 120, message = "Display name must contain between 2 and 120 characters.")
        String displayName) {

    public RegisterRequest {
        email = email == null ? null : email.trim();
        displayName = displayName == null ? null : displayName.trim();
    }

    @Override
    public String toString() {
        return "RegisterRequest[email=" + email + ", password=[REDACTED], displayName=" + displayName + "]";
    }
}
