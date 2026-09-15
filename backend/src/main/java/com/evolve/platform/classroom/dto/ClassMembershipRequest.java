package com.evolve.platform.classroom.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ClassMembershipRequest(
        @NotNull(message = "User ID is required.")
        UUID userId) {
}
