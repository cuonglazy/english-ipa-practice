package com.evolve.platform.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EmailVerificationConfirmRequest(
        @NotBlank(message = "Verification token is required.")
        @Size(max = 1024, message = "Verification token is too long.")
        String token) {

    @Override
    public String toString() {
        return "EmailVerificationConfirmRequest[token=[REDACTED]]";
    }
}
