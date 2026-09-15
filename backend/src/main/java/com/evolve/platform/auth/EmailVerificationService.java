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
public class EmailVerificationService {

    private final UserRepository userRepository;
    private final EmailVerificationTokenRepository tokenRepository;
    private final EmailDeliveryService emailDeliveryService;
    private final OpaqueTokenCodec tokenCodec;
    private final AuthProperties properties;
    private final Clock clock;

    public EmailVerificationService(
            UserRepository userRepository,
            EmailVerificationTokenRepository tokenRepository,
            EmailDeliveryService emailDeliveryService,
            OpaqueTokenCodec tokenCodec,
            AuthProperties properties,
            Clock clock) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.emailDeliveryService = emailDeliveryService;
        this.tokenCodec = tokenCodec;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public void request(String value) {
        String email = DomainValues.normalizedKey(value, "email");
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || user.isEmailVerified()) {
            return;
        }

        Instant now = clock.instant();
        tokenRepository.consumeAllActiveForUser(user.getId(), now);
        String rawToken = tokenCodec.generate();
        Instant expiresAt = now.plus(properties.emailVerificationTtl());
        tokenRepository.save(new EmailVerificationToken(user, tokenCodec.hash(rawToken), expiresAt));
        emailDeliveryService.sendEmailVerification(user.getEmail(), rawToken, expiresAt);
    }

    @Transactional
    public void confirm(String rawToken) {
        EmailVerificationToken token = tokenRepository.findByTokenHashForUpdate(tokenCodec.hash(rawToken))
                .orElseThrow(() -> new ApiException(ApiErrorCode.EMAIL_VERIFICATION_TOKEN_INVALID));
        if (token.isConsumed()) {
            throw new ApiException(ApiErrorCode.EMAIL_VERIFICATION_TOKEN_INVALID);
        }
        Instant now = clock.instant();
        if (token.isExpiredAt(now)) {
            throw new ApiException(ApiErrorCode.EMAIL_VERIFICATION_TOKEN_EXPIRED);
        }

        token.getUser().verifyEmail(now);
        token.consume(now);
    }
}
