package com.evolve.platform.auth;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

@Component
public class BrowserRefreshCookie {

    public static final String NAME = "evolve_refresh";
    static final String PATH = "/api/v1/auth/browser";

    private final AuthProperties properties;
    private final Clock clock;

    public BrowserRefreshCookie(AuthProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public ResponseCookie issue(String rawRefreshToken, Instant expiresAt) {
        Duration remaining = Duration.between(clock.instant(), expiresAt);
        return base(rawRefreshToken)
                .maxAge(remaining.isNegative() ? Duration.ZERO : remaining)
                .build();
    }

    public ResponseCookie clear() {
        return base("").maxAge(Duration.ZERO).build();
    }

    private ResponseCookie.ResponseCookieBuilder base(String value) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite(properties.cookieSameSite())
                .path(PATH);
        if (properties.cookieDomain() != null) {
            builder.domain(properties.cookieDomain());
        }
        return builder;
    }
}
