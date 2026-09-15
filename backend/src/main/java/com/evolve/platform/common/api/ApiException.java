package com.evolve.platform.common.api;

import java.util.Objects;

public class ApiException extends RuntimeException {

    private final ApiErrorCode code;

    public ApiException(ApiErrorCode code) {
        super(Objects.requireNonNull(code, "code is required").getMessage());
        this.code = code;
    }

    public ApiErrorCode getCode() {
        return code;
    }
}
