package com.evolve.platform.classroom.dto;

public record BulkClassStudentsResponse(
        int added,
        int alreadyMembers,
        int invalidUsers) {
}
