package com.evolve.platform.attendance.dto;

import java.util.List;

public record BulkAttendanceResponse(List<AttendanceRecordResponse> records) {

    public BulkAttendanceResponse {
        records = List.copyOf(records);
    }
}
