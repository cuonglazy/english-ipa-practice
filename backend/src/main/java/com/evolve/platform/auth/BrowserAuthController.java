package com.evolve.platform.auth;

import com.evolve.platform.auth.dto.BrowserAuthResponse;
import com.evolve.platform.auth.dto.LoginRequest;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/browser")
public class BrowserAuthController {

    private final AuthService authService;
    private final BrowserRefreshCookie refreshCookie;

    public BrowserAuthController(AuthService authService, BrowserRefreshCookie refreshCookie) {
        this.authService = authService;
        this.refreshCookie = refreshCookie;
    }

    @PostMapping("/login")
    public ResponseEntity<BrowserAuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return authenticated(authService.loginForBrowser(request, userAgent));
    }

    @PostMapping("/refresh")
    public ResponseEntity<BrowserAuthResponse> refresh(
            @CookieValue(name = BrowserRefreshCookie.NAME, required = false) String rawRefreshToken,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(ApiErrorCode.REFRESH_TOKEN_INVALID);
        }
        return authenticated(authService.refreshForBrowser(rawRefreshToken, userAgent));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = BrowserRefreshCookie.NAME, required = false) String rawRefreshToken) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            try {
                authService.logout(rawRefreshToken);
            } catch (ApiException ignored) {
                // A missing, expired, or already-revoked browser session is already logged out.
            }
        }
        return ResponseEntity.status(HttpStatus.NO_CONTENT)
                .header(HttpHeaders.SET_COOKIE, refreshCookie.clear().toString())
                .build();
    }

    private ResponseEntity<BrowserAuthResponse> authenticated(AuthService.AuthenticationResult result) {
        BrowserAuthResponse response = new BrowserAuthResponse(
                result.accessToken(), result.tokenType(), result.expiresIn(), result.user());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE,
                        refreshCookie.issue(result.refreshToken(), result.refreshExpiresAt()).toString())
                .body(response);
    }
}
