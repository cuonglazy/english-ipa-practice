package com.evolve.platform.auth.delivery;

import com.evolve.platform.common.DomainValues;
import com.evolve.platform.organization.OrganizationRole;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Profile({"local", "test"})
public class InMemoryEmailDeliveryService implements EmailDeliveryService {

    private final Map<String, DeliveredToken> verificationTokens = new ConcurrentHashMap<>();
    private final Map<String, DeliveredToken> passwordResetTokens = new ConcurrentHashMap<>();
    private final Map<String, DeliveredInvitation> invitations = new ConcurrentHashMap<>();

    @Override
    public void sendEmailVerification(String email, String rawToken, Instant expiresAt) {
        verificationTokens.put(normalize(email), new DeliveredToken(rawToken, expiresAt));
    }

    @Override
    public void sendPasswordReset(String email, String rawToken, Instant expiresAt) {
        passwordResetTokens.put(normalize(email), new DeliveredToken(rawToken, expiresAt));
    }

    @Override
    public void sendOrganizationInvitation(
            String email,
            String organizationName,
            OrganizationRole role,
            String rawToken,
            Instant expiresAt) {
        invitations.put(normalize(email), new DeliveredInvitation(
                rawToken,
                expiresAt,
                organizationName,
                role));
    }

    public DeliveredToken latestEmailVerification(String email) {
        return verificationTokens.get(normalize(email));
    }

    public DeliveredToken latestPasswordReset(String email) {
        return passwordResetTokens.get(normalize(email));
    }

    public DeliveredInvitation latestOrganizationInvitation(String email) {
        return invitations.get(normalize(email));
    }

    public void clear() {
        verificationTokens.clear();
        passwordResetTokens.clear();
        invitations.clear();
    }

    private static String normalize(String email) {
        return DomainValues.normalizedKey(email, "email");
    }

    public record DeliveredToken(String rawToken, Instant expiresAt) {

        @Override
        public String toString() {
            return "DeliveredToken[rawToken=[REDACTED], expiresAt=" + expiresAt + "]";
        }
    }

    public record DeliveredInvitation(
            String rawToken,
            Instant expiresAt,
            String organizationName,
            OrganizationRole role) {

        @Override
        public String toString() {
            return "DeliveredInvitation[rawToken=[REDACTED], expiresAt=" + expiresAt
                    + ", organizationName=" + organizationName + ", role=" + role + "]";
        }
    }
}
