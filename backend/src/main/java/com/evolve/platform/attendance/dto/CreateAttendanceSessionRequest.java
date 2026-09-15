package com.evolve.platform.attendance.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateAttendanceSessionRequest(
        @NotNull(message = "Session date is required.")
        LocalDate sessionDate,

        @Size(max = 160, message = "Title must contain at most 160 characters.")
        String title,

        @Size(max = 1000, message = "Note must contain at most 1000 characters.")
        String note) {

    public CreateAttendanceSessionRequest {
        title = trim(title);
        note = trim(note);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
