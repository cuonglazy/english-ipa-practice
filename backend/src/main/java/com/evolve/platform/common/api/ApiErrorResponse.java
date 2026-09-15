package com.evolve.platform.common.api;

import java.time.Instant;
import java.util.Map;

public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String code,
        String message,
        String path,
        Map<String, String> fieldErrors) {

    public static ApiErrorResponse of(ApiErrorCode error, String path) {
        return of(error, path, Map.of());
    }

    public static ApiErrorResponse of(
            ApiErrorCode error,
            String path,
            Map<String, String> fieldErrors) {
        return new ApiErrorResponse(
                Instant.now(),
                error.getStatus().value(),
                error.name(),
                error.getMessage(),
                path,
                Map.copyOf(fieldErrors));
    }
}
