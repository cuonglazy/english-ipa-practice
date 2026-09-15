package com.evolve.platform.organization;

import com.evolve.platform.auth.AuthProperties;
import com.evolve.platform.auth.OpaqueTokenCodec;
import com.evolve.platform.auth.delivery.EmailDeliveryService;
import com.evolve.platform.common.DomainValues;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.common.api.PageResponse;
import com.evolve.platform.organization.dto.CreateInvitationRequest;
import com.evolve.platform.organization.dto.OrganizationInvitationResponse;
import com.evolve.platform.organization.dto.OrganizationMemberResponse;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

@Service
public class OrganizationInvitationService {

    private final OrganizationInvitationRepository invitationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final UserRepository userRepository;
    private final EmailDeliveryService emailDeliveryService;
    private final OpaqueTokenCodec tokenCodec;
    private final AuthProperties properties;
    private final Clock clock;

    public OrganizationInvitationService(
            OrganizationInvitationRepository invitationRepository,
            OrganizationMembershipRepository membershipRepository,
            OrganizationAuthorizationService authorizationService,
            UserRepository userRepository,
            EmailDeliveryService emailDeliveryService,
            OpaqueTokenCodec tokenCodec,
            AuthProperties properties,
            Clock clock) {
        this.invitationRepository = invitationRepository;
        this.membershipRepository = membershipRepository;
        this.authorizationService = authorizationService;
        this.userRepository = userRepository;
        this.emailDeliveryService = emailDeliveryService;
        this.tokenCodec = tokenCodec;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public OrganizationInvitationResponse invite(
            UUID organizationId,
            UUID actorUserId,
            CreateInvitationRequest request) {
        OrganizationMembership actor = authorizationService.requireAdministration(organizationId, actorUserId);
        if (request.role() == OrganizationRole.OWNER) {
            throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
        }

        String email = DomainValues.normalizedKey(request.email(), "email");
        userRepository.findByEmail(email).ifPresent(user -> {
            if (membershipRepository.existsByOrganization_IdAndUser_Id(organizationId, user.getId())) {
                throw new ApiException(ApiErrorCode.MEMBERSHIP_ALREADY_EXISTS);
            }
        });

        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.invitationTtl());
        String rawToken = tokenCodec.generate();
        OrganizationInvitation invitation = invitationRepository.saveAndFlush(new OrganizationInvitation(
                actor.getOrganization(),
                email,
                request.role(),
                tokenCodec.hash(rawToken),
                expiresAt,
                actor.getUser()));
        emailDeliveryService.sendOrganizationInvitation(
                email,
                actor.getOrganization().getName(),
                request.role(),
                rawToken,
                expiresAt);
        return OrganizationInvitationResponse.from(invitation);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrganizationInvitationResponse> list(
            UUID organizationId,
            UUID actorUserId,
            int page,
            int size) {
        authorizationService.requireTeachingAccess(organizationId, actorUserId);
        Page<OrganizationInvitation> invitations = invitationRepository.findAllByOrganization_Id(
                organizationId,
                PageRequest.of(page, size, Sort.by("createdAt").descending()));
        return PageResponse.from(invitations, OrganizationInvitationResponse::from);
    }

    @Transactional
    public OrganizationMemberResponse accept(UUID userId, String rawToken) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.UNAUTHORIZED));
        OrganizationInvitation invitation = invitationRepository
                .findByTokenHashForUpdate(hashForLookup(rawToken))
                .orElseThrow(() -> new ApiException(ApiErrorCode.INVITATION_INVALID));

        if (invitation.isAccepted()) {
            throw new ApiException(ApiErrorCode.INVITATION_ALREADY_ACCEPTED);
        }
        if (invitation.isRevoked()) {
            throw new ApiException(ApiErrorCode.INVITATION_INVALID);
        }
        if (invitation.isExpiredAt(clock.instant())) {
            throw new ApiException(ApiErrorCode.INVITATION_EXPIRED);
        }
        if (!invitation.getEmail().equals(user.getEmail())) {
            throw new ApiException(ApiErrorCode.INVITATION_EMAIL_MISMATCH);
        }
        UUID organizationId = invitation.getOrganization().getId();
        if (membershipRepository.existsByOrganization_IdAndUser_Id(organizationId, userId)) {
            throw new ApiException(ApiErrorCode.MEMBERSHIP_ALREADY_EXISTS);
        }

        OrganizationMembership membership = new OrganizationMembership(
                invitation.getOrganization(),
                user,
                invitation.getRole());
        try {
            membershipRepository.saveAndFlush(membership);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.MEMBERSHIP_ALREADY_EXISTS);
        }
        invitation.accept(clock.instant());
        return OrganizationMemberResponse.from(membership);
    }

    @Transactional
    public void revoke(UUID organizationId, UUID actorUserId, UUID invitationId) {
        authorizationService.requireAdministration(organizationId, actorUserId);
        OrganizationInvitation invitation = invitationRepository
                .findByOrganization_IdAndId(organizationId, invitationId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.INVITATION_NOT_FOUND));
        if (invitation.isAccepted()) {
            throw new ApiException(ApiErrorCode.INVITATION_ALREADY_ACCEPTED);
        }
        invitation.revoke(clock.instant());
    }

    private String hashForLookup(String rawToken) {
        try {
            return tokenCodec.hash(rawToken);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVITATION_INVALID);
        }
    }
}
