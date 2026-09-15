package com.evolve.platform.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PasswordResetConfirmRequest(
        @NotBlank(message = "Password reset token is required.")
        @Size(max = 1024, message = "Password reset token is too long.")
        String token,

        @NotBlank(message = "New password is required.")
        @Size(min = 10, max = 72, message = "Password must contain between 10 and 72 characters.")
        String newPassword) {

    @Override
    public String toString() {
        return "PasswordResetConfirmRequest[token=[REDACTED], newPassword=[REDACTED]]";
    }
}
