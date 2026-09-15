package com.evolve.platform.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LogoutRequest(
        @NotBlank(message = "Refresh token is required.")
        @Size(max = 1024, message = "Refresh token is too long.")
        String refreshToken) {

    @Override
    public String toString() {
        return "LogoutRequest[refreshToken=[REDACTED]]";
    }
}
