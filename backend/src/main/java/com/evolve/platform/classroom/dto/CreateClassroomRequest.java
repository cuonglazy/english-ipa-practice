package com.evolve.platform.classroom.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateClassroomRequest(
        @NotBlank(message = "Classroom name is required.")
        @Size(min = 2, max = 120, message = "Classroom name must contain between 2 and 120 characters.")
        String name,

        @Size(max = 40, message = "Classroom code must contain at most 40 characters.")
        String code,

        @Size(max = 1000, message = "Classroom description must contain at most 1000 characters.")
        String description,

        LocalDate startDate,
        LocalDate endDate) {

    public CreateClassroomRequest {
        name = trim(name);
        code = trim(code);
        description = trim(description);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
