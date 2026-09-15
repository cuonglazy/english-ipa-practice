package com.evolve.platform.organization;

import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

@Component
public class OrganizationSlugService {

    public String normalizeOrGenerate(String requestedSlug, String organizationName) {
        String source = requestedSlug == null || requestedSlug.isBlank() ? organizationName : requestedSlug;
        String normalized = Normalizer.normalize(source.trim(), Normalizer.Form.NFD)
                .replace("đ", "d")
                .replace("Đ", "D")
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "")
                .replaceAll("-{2,}", "-");
        if (normalized.isBlank()) {
            normalized = "organization-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return normalized.length() <= 80 ? normalized : trimTrailingHyphen(normalized.substring(0, 80));
    }

    private static String trimTrailingHyphen(String value) {
        return value.replaceAll("-+$", "");
    }
}
