package com.evolve.platform.attendance.dto;

public record StudentAttendanceSummaryResponse(
        long sessionsConsidered,
        long present,
        long absent,
        long late,
        long excused,
        long unmarked,
        Double attendanceRate) {
}
