package com.evolve.platform.attendance;

import java.util.Locale;

public enum AttendanceStatus {
    PRESENT,
    ABSENT,
    LATE,
    EXCUSED;

    public static AttendanceStatus fromApiValue(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Attendance status is required");
        }
        return valueOf(value.trim().toUpperCase(Locale.ROOT));
    }
}
