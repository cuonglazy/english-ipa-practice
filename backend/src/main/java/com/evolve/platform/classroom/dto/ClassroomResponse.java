package com.evolve.platform.classroom.dto;

import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ClassroomResponse(
        UUID id,
        UUID organizationId,
        String name,
        String code,
        String description,
        ClassroomStatus status,
        LocalDate startDate,
        LocalDate endDate,
        long teacherCount,
        long studentCount,
        Instant createdAt,
        Instant updatedAt) {

    public static ClassroomResponse from(Classroom classroom, long teacherCount, long studentCount) {
        return new ClassroomResponse(
                classroom.getId(),
                classroom.getOrganization().getId(),
                classroom.getName(),
                classroom.getCode(),
                classroom.getDescription(),
                classroom.getStatus(),
                classroom.getStartDate(),
                classroom.getEndDate(),
                teacherCount,
                studentCount,
                classroom.getCreatedAt(),
                classroom.getUpdatedAt());
    }
}
