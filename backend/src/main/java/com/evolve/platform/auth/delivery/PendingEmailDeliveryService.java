package com.evolve.platform.auth.delivery;

import com.evolve.platform.organization.OrganizationRole;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
@Profile("!local & !test")
public class PendingEmailDeliveryService implements EmailDeliveryService {

    @Override
    public void sendEmailVerification(String email, String rawToken, Instant expiresAt) {
        // A transactional email provider is intentionally deferred to a later phase.
    }

    @Override
    public void sendPasswordReset(String email, String rawToken, Instant expiresAt) {
        // A transactional email provider is intentionally deferred to a later phase.
    }

    @Override
    public void sendOrganizationInvitation(
            String email,
            String organizationName,
            OrganizationRole role,
            String rawToken,
            Instant expiresAt) {
        // A transactional email provider is intentionally deferred to a later phase.
    }
}
