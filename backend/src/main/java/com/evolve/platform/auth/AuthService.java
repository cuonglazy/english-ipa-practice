package com.evolve.platform.auth;

import com.evolve.platform.auth.dto.AuthResponse;
import com.evolve.platform.auth.dto.LoginRequest;
import com.evolve.platform.auth.dto.RegisterRequest;
import com.evolve.platform.auth.dto.UserSummary;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class AuthService {

    private static final String TOKEN_TYPE = "Bearer";

    private final UserRepository userRepository;
    private final PasswordService passwordService;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    public AuthService(
            UserRepository userRepository,
            PasswordService passwordService,
            JwtService jwtService,
            RefreshTokenService refreshTokenService) {
        this.userRepository = userRepository;
        this.passwordService = passwordService;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
    }

    @Transactional
    public UserSummary register(RegisterRequest request) {
        String email = DomainValues.normalizedKey(request.email(), "email");
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(ApiErrorCode.EMAIL_ALREADY_EXISTS);
        }

        User user = new User(
                email,
                request.displayName(),
                passwordService.hash(request.password()));
        try {
            return UserSummary.from(userRepository.saveAndFlush(user));
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.EMAIL_ALREADY_EXISTS);
        }
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String userAgent) {
        return loginForBrowser(request, userAgent).toLegacyResponse();
    }

    @Transactional
    public AuthenticationResult loginForBrowser(LoginRequest request, String userAgent) {
        String email = DomainValues.normalizedKey(request.email(), "email");
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            passwordService.performDummyCheck(request.password());
            throw new ApiException(ApiErrorCode.INVALID_CREDENTIALS);
        }
        if (User.PASSWORD_RESET_REQUIRED_HASH.equals(user.getPasswordHash())) {
            passwordService.performDummyCheck(request.password());
            throw new ApiException(ApiErrorCode.PASSWORD_RESET_REQUIRED);
        }
        if (!passwordService.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(ApiErrorCode.INVALID_CREDENTIALS);
        }
        return issueTokenPair(user, refreshTokenService.issue(user, userAgent));
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse refresh(String rawRefreshToken, String userAgent) {
        return refreshForBrowser(rawRefreshToken, userAgent).toLegacyResponse();
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthenticationResult refreshForBrowser(String rawRefreshToken, String userAgent) {
        RefreshTokenService.RotatedRefreshToken rotation =
                refreshTokenService.rotate(rawRefreshToken, userAgent);
        return issueTokenPair(rotation.user(), rotation.refreshToken());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenService.revoke(rawRefreshToken);
    }

    private AuthenticationResult issueTokenPair(
            User user,
            RefreshTokenService.IssuedRefreshToken refreshToken) {
        JwtService.IssuedAccessToken accessToken = jwtService.issue(user);
        return new AuthenticationResult(
                accessToken.value(),
                refreshToken.value(),
                TOKEN_TYPE,
                accessToken.expiresInSeconds(),
                UserSummary.from(user),
                refreshToken.expiresAt());
    }

    public record AuthenticationResult(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresIn,
            UserSummary user,
            Instant refreshExpiresAt) {

        AuthResponse toLegacyResponse() {
            return new AuthResponse(accessToken, refreshToken, tokenType, expiresIn, user);
        }

        @Override
        public String toString() {
            return "AuthenticationResult[accessToken=[REDACTED], refreshToken=[REDACTED], tokenType="
                    + tokenType + ", expiresIn=" + expiresIn + ", user=" + user
                    + ", refreshExpiresAt=" + refreshExpiresAt + "]";
        }
    }
}
