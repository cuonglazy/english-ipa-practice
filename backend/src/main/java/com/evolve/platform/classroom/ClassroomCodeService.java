package com.evolve.platform.classroom;

import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

@Component
public class ClassroomCodeService {

    private static final int MAX_LENGTH = 40;

    public String normalizeOrGenerate(String requestedCode, String classroomName) {
        String source = requestedCode == null || requestedCode.isBlank()
                ? classroomName
                : requestedCode;
        String normalized = Normalizer.normalize(source, Normalizer.Form.NFD)
                .replace("đ", "d")
                .replace("Đ", "D")
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.isBlank()) {
            normalized = "class-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return trimToLimit(normalized);
    }

    public String withSuffix(String base, int suffix) {
        String value = "-" + suffix;
        return trimToLimit(base, MAX_LENGTH - value.length()) + value;
    }

    private String trimToLimit(String value) {
        return trimToLimit(value, MAX_LENGTH);
    }

    private String trimToLimit(String value, int limit) {
        String shortened = value.length() <= limit ? value : value.substring(0, limit);
        return shortened.replaceAll("-+$", "");
    }
}
