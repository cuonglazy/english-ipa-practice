package com.evolve.platform.attendance.dto;

public record ClassAttendanceSummaryResponse(
        long sessionCount,
        long studentSnapshotCount,
        long presentCount,
        long absentCount,
        long lateCount,
        long excusedCount,
        long unmarkedCount,
        Double attendanceRate) {
}
