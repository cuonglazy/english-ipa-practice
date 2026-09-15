package com.evolve.platform.organization.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AcceptInvitationRequest(
        @NotBlank(message = "Invitation token is required.")
        @Size(max = 1024, message = "Invitation token is too long.")
        String token) {

    @Override
    public String toString() {
        return "AcceptInvitationRequest[token=[REDACTED]]";
    }
}
