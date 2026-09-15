package com.evolve.platform.auth.delivery;

import com.evolve.platform.organization.OrganizationRole;

import java.time.Instant;

public interface EmailDeliveryService {

    void sendEmailVerification(String email, String rawToken, Instant expiresAt);

    void sendPasswordReset(String email, String rawToken, Instant expiresAt);

    void sendOrganizationInvitation(
            String email,
            String organizationName,
            OrganizationRole role,
            String rawToken,
            Instant expiresAt);
}
