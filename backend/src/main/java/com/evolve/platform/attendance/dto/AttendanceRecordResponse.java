package com.evolve.platform.attendance.dto;

import com.evolve.platform.attendance.AttendanceRecord;
import com.evolve.platform.attendance.AttendanceStatus;

import java.time.Instant;
import java.util.UUID;

public record AttendanceRecordResponse(
        UUID id,
        UUID sessionId,
        UUID studentId,
        AttendanceStatus status,
        String note,
        Instant markedAt,
        AttendanceActorResponse markedBy) {

    public static AttendanceRecordResponse from(AttendanceRecord record) {
        return new AttendanceRecordResponse(
                record.getId(),
                record.getSession().getId(),
                record.getSnapshotStudent().getStudentUser().getId(),
                record.getStatus(),
                record.getNote(),
                record.getMarkedAt(),
                AttendanceActorResponse.from(record.getMarkedBy()));
    }
}
