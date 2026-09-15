package com.evolve.platform.auth;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

@Service
public class RefreshTokenService {

    private final RefreshTokenRepository repository;
    private final AuthProperties properties;
    private final Clock clock;
    private final OpaqueTokenCodec tokenCodec;

    public RefreshTokenService(
            RefreshTokenRepository repository,
            AuthProperties properties,
            Clock clock,
            OpaqueTokenCodec tokenCodec) {
        this.repository = repository;
        this.properties = properties;
        this.clock = clock;
        this.tokenCodec = tokenCodec;
    }

    @Transactional
    public IssuedRefreshToken issue(User user, String userAgent) {
        return issueAt(user, userAgent, clock.instant(), UUID.randomUUID(), null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public RotatedRefreshToken rotate(String rawToken, String userAgent) {
        Instant now = clock.instant();
        RefreshToken existing = repository.findByTokenHashForUpdate(hashForLookup(rawToken))
                .orElseThrow(() -> new ApiException(ApiErrorCode.REFRESH_TOKEN_INVALID));
        if (existing.isRevoked()) {
            repository.revokeActiveFamily(existing.getFamilyId(), now);
            throw new ApiException(ApiErrorCode.REFRESH_TOKEN_INVALID);
        }
        if (existing.isExpiredAt(now)) {
            existing.revoke(now);
            throw new ApiException(ApiErrorCode.REFRESH_TOKEN_EXPIRED);
        }

        IssuedRefreshToken replacement = issueAt(
                existing.getUser(),
                userAgent,
                now,
                existing.getFamilyId(),
                existing.getId());
        existing.consume(now, replacement.id());
        return new RotatedRefreshToken(existing.getUser(), replacement);
    }

    @Transactional
    public void revoke(String rawToken) {
        repository.findByTokenHashForUpdate(hashForLookup(rawToken))
                .ifPresent(token -> token.revoke(clock.instant()));
    }

    @Transactional
    public int revokeAllForUser(UUID userId) {
        return repository.revokeAllActiveForUser(userId, clock.instant());
    }

    private IssuedRefreshToken issueAt(
            User user,
            String userAgent,
            Instant now,
            UUID familyId,
            UUID parentTokenId) {
        String rawToken = tokenCodec.generate();
        Instant expiresAt = now.plus(properties.refreshTtl());
        RefreshToken stored = repository.saveAndFlush(new RefreshToken(
                user,
                tokenCodec.hash(rawToken),
                familyId,
                parentTokenId,
                expiresAt,
                userAgent));
        return new IssuedRefreshToken(stored.getId(), rawToken, expiresAt);
    }

    private String hashForLookup(String rawToken) {
        try {
            return tokenCodec.hash(rawToken);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.REFRESH_TOKEN_INVALID);
        }
    }

    public record IssuedRefreshToken(UUID id, String value, Instant expiresAt) {

        @Override
        public String toString() {
            return "IssuedRefreshToken[id=" + id + ", value=[REDACTED], expiresAt=" + expiresAt + "]";
        }
    }

    public record RotatedRefreshToken(User user, IssuedRefreshToken refreshToken) {
    }
}
