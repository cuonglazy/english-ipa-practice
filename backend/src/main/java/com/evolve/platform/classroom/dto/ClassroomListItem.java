package com.evolve.platform.classroom.dto;

import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomStatus;

import java.time.LocalDate;
import java.util.UUID;

public record ClassroomListItem(
        UUID id,
        UUID organizationId,
        String name,
        String code,
        String description,
        ClassroomStatus status,
        LocalDate startDate,
        LocalDate endDate) {

    public static ClassroomListItem from(Classroom classroom) {
        return new ClassroomListItem(
                classroom.getId(),
                classroom.getOrganization().getId(),
                classroom.getName(),
                classroom.getCode(),
                classroom.getDescription(),
                classroom.getStatus(),
                classroom.getStartDate(),
                classroom.getEndDate());
    }
}
