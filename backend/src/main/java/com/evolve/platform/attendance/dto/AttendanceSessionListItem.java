package com.evolve.platform.attendance.dto;

import com.evolve.platform.attendance.AttendanceSession;
import com.evolve.platform.attendance.AttendanceSessionStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record AttendanceSessionListItem(
        UUID id,
        LocalDate sessionDate,
        String title,
        AttendanceSessionStatus status,
        AttendanceActorResponse createdBy,
        Instant createdAt) {

    public static AttendanceSessionListItem from(AttendanceSession session) {
        return new AttendanceSessionListItem(
                session.getId(),
                session.getSessionDate(),
                session.getTitle(),
                session.getStatus(),
                AttendanceActorResponse.from(session.getCreatedBy()),
                session.getCreatedAt());
    }
}
