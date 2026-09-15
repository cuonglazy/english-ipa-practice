package com.evolve.platform.attendance.dto;

import com.evolve.platform.attendance.AttendanceSessionStudentRepository.AttendanceHistoryView;
import com.evolve.platform.attendance.AttendanceStatus;

import java.time.LocalDate;
import java.util.UUID;

public record AttendanceHistoryItem(
        UUID organizationId,
        String organizationName,
        UUID classId,
        String className,
        UUID sessionId,
        LocalDate sessionDate,
        AttendanceStatus status,
        String note) {

    public static AttendanceHistoryItem from(AttendanceHistoryView view) {
        return new AttendanceHistoryItem(
                view.getOrganizationId(),
                view.getOrganizationName(),
                view.getClassId(),
                view.getClassName(),
                view.getSessionId(),
                view.getSessionDate(),
                view.getStatus(),
                view.getNote());
    }
}
