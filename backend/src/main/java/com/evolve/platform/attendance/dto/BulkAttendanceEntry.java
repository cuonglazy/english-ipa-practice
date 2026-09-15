package com.evolve.platform.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record BulkAttendanceEntry(
        @NotNull(message = "Student ID is required.")
        UUID studentId,

        @NotBlank(message = "Attendance status is required.")
        String status,

        @Size(max = 500, message = "Attendance note must contain at most 500 characters.")
        String note) {

    public BulkAttendanceEntry {
        status = trim(status);
        note = trim(note);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
