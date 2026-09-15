package com.evolve.platform.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MarkAttendanceRequest(
        @NotBlank(message = "Attendance status is required.")
        String status,

        @Size(max = 500, message = "Attendance note must contain at most 500 characters.")
        String note) {

    public MarkAttendanceRequest {
        status = trim(status);
        note = trim(note);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
