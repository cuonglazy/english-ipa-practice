package com.evolve.platform.classroom.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record BulkClassStudentsRequest(
        @NotEmpty(message = "At least one user ID is required.")
        List<@Valid @NotNull(message = "User ID must not be null.") UUID> userIds) {

    public BulkClassStudentsRequest {
        userIds = userIds == null ? null : List.copyOf(userIds);
    }
}
