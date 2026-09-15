package com.evolve.platform.organization;

import com.evolve.platform.common.BaseEntity;
import com.evolve.platform.common.DomainValues;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.ZoneId;
import java.util.Locale;

@Entity
@Table(name = "organizations", uniqueConstraints = {
        @UniqueConstraint(name = "uk_organizations_slug", columnNames = "slug")
})
public class Organization extends BaseEntity {

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 80, updatable = false)
    private String slug;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "country_code", length = 2)
    private String countryCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrganizationStatus status;

    protected Organization() {
    }

    public Organization(String name, String slug) {
        this(name, slug, "UTC", null);
    }

    public Organization(String name, String slug, String timezone, String countryCode) {
        this.name = DomainValues.requiredText(name, "name");
        this.slug = DomainValues.normalizedKey(slug, "slug");
        this.timezone = validTimezone(timezone);
        this.countryCode = normalizeCountryCode(countryCode);
        this.status = OrganizationStatus.ACTIVE;
    }

    public void rename(String name) {
        this.name = DomainValues.requiredText(name, "name");
    }

    public void updateDetails(String name, String timezone, String countryCode) {
        if (name != null) {
            this.name = DomainValues.requiredText(name, "name");
        }
        if (timezone != null) {
            this.timezone = validTimezone(timezone);
        }
        if (countryCode != null) {
            this.countryCode = normalizeCountryCode(countryCode);
        }
    }

    public String getName() {
        return name;
    }

    public String getSlug() {
        return slug;
    }

    public String getTimezone() {
        return timezone;
    }

    public String getCountryCode() {
        return countryCode;
    }

    public OrganizationStatus getStatus() {
        return status;
    }

    private static String validTimezone(String value) {
        String timezone = DomainValues.requiredText(value, "timezone");
        ZoneId.of(timezone);
        return timezone;
    }

    private static String normalizeCountryCode(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String countryCode = value.trim().toUpperCase(Locale.ROOT);
        if (!countryCode.matches("[A-Z]{2}")) {
            throw new IllegalArgumentException("countryCode must be a two-letter ISO code");
        }
        return countryCode;
    }
}
