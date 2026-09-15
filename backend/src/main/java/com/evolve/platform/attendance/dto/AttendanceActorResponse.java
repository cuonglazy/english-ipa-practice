package com.evolve.platform.attendance.dto;

import com.evolve.platform.user.User;

import java.util.UUID;

public record AttendanceActorResponse(UUID userId, String displayName) {

    public static AttendanceActorResponse from(User user) {
        return new AttendanceActorResponse(user.getId(), user.getDisplayName());
    }
}
