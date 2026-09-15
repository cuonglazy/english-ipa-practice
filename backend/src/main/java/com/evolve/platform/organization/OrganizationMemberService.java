package com.evolve.platform.organization;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.common.api.PageResponse;
import com.evolve.platform.organization.dto.OrganizationMemberResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class OrganizationMemberService {

    private final OrganizationMembershipRepository membershipRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final OrganizationMembershipUsageGuard usageGuard;

    public OrganizationMemberService(
            OrganizationMembershipRepository membershipRepository,
            OrganizationAuthorizationService authorizationService,
            OrganizationMembershipUsageGuard usageGuard) {
        this.membershipRepository = membershipRepository;
        this.authorizationService = authorizationService;
        this.usageGuard = usageGuard;
    }

    @Transactional(readOnly = true)
    public PageResponse<OrganizationMemberResponse> list(
            UUID organizationId,
            UUID actorUserId,
            int page,
            int size) {
        authorizationService.requireTeachingAccess(organizationId, actorUserId);
        Page<OrganizationMembership> memberships = membershipRepository.findAllByOrganization_Id(
                organizationId,
                PageRequest.of(page, size, Sort.by("createdAt").ascending()));
        return PageResponse.from(memberships, OrganizationMemberResponse::from);
    }

    @Transactional
    public OrganizationMemberResponse updateRole(
            UUID organizationId,
            UUID actorUserId,
            UUID membershipId,
            OrganizationRole newRole) {
        OrganizationMembership actor = authorizationService.requireMembership(organizationId, actorUserId);
        OrganizationMembership target = membershipRepository.findByOrganization_IdAndId(organizationId, membershipId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.MEMBERSHIP_NOT_FOUND));

        requireCanChangeRole(actor, target, newRole);
        if (target.getRole() == OrganizationRole.OWNER && newRole != OrganizationRole.OWNER) {
            protectLastOwner(organizationId);
        }
        if (target.getRole() != newRole) {
            usageGuard.requireUnused(organizationId, membershipId);
        }
        target.changeRole(newRole);
        return OrganizationMemberResponse.from(target);
    }

    @Transactional
    public void remove(UUID organizationId, UUID actorUserId, UUID membershipId) {
        OrganizationMembership actor = authorizationService.requireMembership(organizationId, actorUserId);
        OrganizationMembership target = membershipRepository.findByOrganization_IdAndId(organizationId, membershipId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.MEMBERSHIP_NOT_FOUND));

        if (target.getRole() == OrganizationRole.OWNER) {
            protectLastOwner(organizationId);
            throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
        }
        usageGuard.requireUnused(organizationId, membershipId);
        if (actor.getRole() == OrganizationRole.OWNER) {
            membershipRepository.delete(target);
            return;
        }
        if (actor.getRole() == OrganizationRole.ADMIN
                && (target.getRole() == OrganizationRole.TEACHER
                || target.getRole() == OrganizationRole.STUDENT)) {
            membershipRepository.delete(target);
            return;
        }
        throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
    }

    private void requireCanChangeRole(
            OrganizationMembership actor,
            OrganizationMembership target,
            OrganizationRole newRole) {
        if (actor.getRole() == OrganizationRole.OWNER) {
            return;
        }
        boolean adminCanManage = actor.getRole() == OrganizationRole.ADMIN
                && (target.getRole() == OrganizationRole.TEACHER
                || target.getRole() == OrganizationRole.STUDENT)
                && (newRole == OrganizationRole.TEACHER
                || newRole == OrganizationRole.STUDENT);
        if (!adminCanManage) {
            throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
        }
    }

    private void protectLastOwner(UUID organizationId) {
        if (membershipRepository.findAllByOrganizationAndRoleForUpdate(
                organizationId,
                OrganizationRole.OWNER).size() <= 1) {
            throw new ApiException(ApiErrorCode.LAST_OWNER_PROTECTED);
        }
    }

}
