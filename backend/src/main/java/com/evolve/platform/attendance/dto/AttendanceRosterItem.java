package com.evolve.platform.attendance.dto;

import com.evolve.platform.attendance.AttendanceSessionStudentRepository.AttendanceRosterView;
import com.evolve.platform.attendance.AttendanceStatus;

import java.time.Instant;
import java.util.UUID;

public record AttendanceRosterItem(
        UUID studentId,
        String displayName,
        String email,
        AttendanceStatus status,
        String note,
        Instant markedAt,
        AttendanceActorResponse markedBy) {

    public static AttendanceRosterItem from(AttendanceRosterView view) {
        AttendanceActorResponse marker = view.getMarkedByUserId() == null
                ? null
                : new AttendanceActorResponse(
                        view.getMarkedByUserId(), view.getMarkedByDisplayName());
        return new AttendanceRosterItem(
                view.getStudentId(),
                view.getDisplayName(),
                view.getEmail(),
                view.getStatus(),
                view.getNote(),
                view.getMarkedAt(),
                marker);
    }
}
