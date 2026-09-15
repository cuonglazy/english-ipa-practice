package com.evolve.platform.auth.dto;

public record BrowserAuthResponse(
        String accessToken,
        String tokenType,
        long expiresIn,
        UserSummary user) {

    @Override
    public String toString() {
        return "BrowserAuthResponse[accessToken=[REDACTED], tokenType="
                + tokenType + ", expiresIn=" + expiresIn + ", user=" + user + "]";
    }
}
