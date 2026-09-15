package com.evolve.platform.common;

import java.util.Locale;
import java.util.Objects;

public final class DomainValues {

    private DomainValues() {
    }

    public static String requiredText(String value, String fieldName) {
        String normalized = Objects.requireNonNull(value, fieldName + " is required").trim();
        if (normalized.isEmpty()) {
            throw new IllegalArgumentException(fieldName + " must not be blank");
        }
        return normalized;
    }

    public static String normalizedKey(String value, String fieldName) {
        return requiredText(value, fieldName).toLowerCase(Locale.ROOT);
    }
}
