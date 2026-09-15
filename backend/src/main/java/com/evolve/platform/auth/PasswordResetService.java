package com.evolve.platform.auth;

import com.evolve.platform.auth.delivery.EmailDeliveryService;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Service
public class PasswordResetService {

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final EmailDeliveryService emailDeliveryService;
    private final OpaqueTokenCodec tokenCodec;
    private final PasswordService passwordService;
    private final RefreshTokenService refreshTokenService;
    private final AuthProperties properties;
    private final Clock clock;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            EmailDeliveryService emailDeliveryService,
            OpaqueTokenCodec tokenCodec,
            PasswordService passwordService,
            RefreshTokenService refreshTokenService,
            AuthProperties properties,
            Clock clock) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.emailDeliveryService = emailDeliveryService;
        this.tokenCodec = tokenCodec;
        this.passwordService = passwordService;
        this.refreshTokenService = refreshTokenService;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public void request(String value) {
        String email = DomainValues.normalizedKey(value, "email");
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            return;
        }

        Instant now = clock.instant();
        tokenRepository.consumeAllActiveForUser(user.getId(), now);
        String rawToken = tokenCodec.generate();
        Instant expiresAt = now.plus(properties.passwordResetTtl());
        tokenRepository.save(new PasswordResetToken(user, tokenCodec.hash(rawToken), expiresAt));
        emailDeliveryService.sendPasswordReset(user.getEmail(), rawToken, expiresAt);
    }

    @Transactional
    public void confirm(String rawToken, String newPassword) {
        PasswordResetToken token = tokenRepository.findByTokenHashForUpdate(tokenCodec.hash(rawToken))
                .orElseThrow(() -> new ApiException(ApiErrorCode.PASSWORD_RESET_TOKEN_INVALID));
        if (token.isConsumed()) {
            throw new ApiException(ApiErrorCode.PASSWORD_RESET_TOKEN_INVALID);
        }
        Instant now = clock.instant();
        if (token.isExpiredAt(now)) {
            throw new ApiException(ApiErrorCode.PASSWORD_RESET_TOKEN_EXPIRED);
        }

        User user = token.getUser();
        user.changePasswordHash(passwordService.hash(newPassword));
        token.consume(now);
        refreshTokenService.revokeAllForUser(user.getId());
    }
}
