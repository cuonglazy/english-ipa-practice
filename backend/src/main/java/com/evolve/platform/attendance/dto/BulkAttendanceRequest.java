package com.evolve.platform.attendance.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record BulkAttendanceRequest(
        @NotEmpty(message = "At least one attendance record is required.")
        List<@NotNull(message = "Attendance entry is required.") @Valid BulkAttendanceEntry> records) {

    public BulkAttendanceRequest {
        records = records == null ? null : List.copyOf(records);
    }
}
