package com.evolve.platform.organization;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

@Service("organizationAuthorization")
@Transactional(readOnly = true)
public class OrganizationAuthorizationService {

    private static final Set<OrganizationRole> ADMINISTRATION_ROLES =
            EnumSet.of(OrganizationRole.OWNER, OrganizationRole.ADMIN);
    private static final Set<OrganizationRole> TEACHING_ROLES =
            EnumSet.of(OrganizationRole.OWNER, OrganizationRole.ADMIN, OrganizationRole.TEACHER);
    private static final Set<OrganizationRole> LEARNING_ROLES =
            EnumSet.allOf(OrganizationRole.class);

    private final OrganizationMembershipRepository membershipRepository;

    public OrganizationAuthorizationService(OrganizationMembershipRepository membershipRepository) {
        this.membershipRepository = membershipRepository;
    }

    public OrganizationMembership requireMembership(UUID organizationId, UUID userId) {
        return membershipRepository.findByOrganization_IdAndUser_Id(organizationId, userId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.FORBIDDEN));
    }

    public OrganizationMembership requireAnyRole(
            UUID organizationId,
            UUID userId,
            OrganizationRole... allowedRoles) {
        Set<OrganizationRole> roles = allowedRoles.length == 0
                ? EnumSet.noneOf(OrganizationRole.class)
                : EnumSet.copyOf(Arrays.asList(allowedRoles));
        OrganizationMembership membership = requireMembership(organizationId, userId);
        if (!roles.contains(membership.getRole())) {
            throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
        }
        return membership;
    }

    public OrganizationMembership requireAdministration(UUID organizationId, UUID userId) {
        return requireAnyRole(organizationId, userId, ADMINISTRATION_ROLES.toArray(OrganizationRole[]::new));
    }

    public OrganizationMembership requireTeachingAccess(UUID organizationId, UUID userId) {
        return requireAnyRole(organizationId, userId, TEACHING_ROLES.toArray(OrganizationRole[]::new));
    }

    public OrganizationMembership requireLearningAccess(UUID organizationId, UUID userId) {
        return requireAnyRole(organizationId, userId, LEARNING_ROLES.toArray(OrganizationRole[]::new));
    }
}
