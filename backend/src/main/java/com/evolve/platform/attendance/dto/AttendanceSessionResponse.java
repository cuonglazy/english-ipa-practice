package com.evolve.platform.attendance.dto;

import com.evolve.platform.attendance.AttendanceSession;
import com.evolve.platform.attendance.AttendanceSessionStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record AttendanceSessionResponse(
        UUID id,
        UUID organizationId,
        UUID classroomId,
        LocalDate sessionDate,
        String title,
        String note,
        AttendanceSessionStatus status,
        AttendanceActorResponse createdBy,
        long present,
        long absent,
        long late,
        long excused,
        long unmarked,
        long totalStudents,
        Instant createdAt,
        Instant updatedAt) {

    public static AttendanceSessionResponse from(
            AttendanceSession session,
            long present,
            long absent,
            long late,
            long excused,
            long unmarked,
            long totalStudents) {
        return new AttendanceSessionResponse(
                session.getId(),
                session.getOrganization().getId(),
                session.getClassroom().getId(),
                session.getSessionDate(),
                session.getTitle(),
                session.getNote(),
                session.getStatus(),
                AttendanceActorResponse.from(session.getCreatedBy()),
                present,
                absent,
                late,
                excused,
                unmarked,
                totalStudents,
                session.getCreatedAt(),
                session.getUpdatedAt());
    }
}
