package com.evolve.platform.organization;

import com.evolve.platform.classroom.ClassroomRepository;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.organization.dto.CreateOrganizationRequest;
import com.evolve.platform.organization.dto.OrganizationAdminSummaryResponse;
import com.evolve.platform.organization.dto.OrganizationListItem;
import com.evolve.platform.organization.dto.OrganizationResponse;
import com.evolve.platform.organization.dto.UpdateOrganizationRequest;
import com.evolve.platform.user.User;
import com.evolve.platform.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DateTimeException;
import java.util.List;
import java.util.UUID;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final ClassroomRepository classroomRepository;
    private final UserRepository userRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final OrganizationSlugService slugService;

    public OrganizationService(
            OrganizationRepository organizationRepository,
            OrganizationMembershipRepository membershipRepository,
            ClassroomRepository classroomRepository,
            UserRepository userRepository,
            OrganizationAuthorizationService authorizationService,
            OrganizationSlugService slugService) {
        this.organizationRepository = organizationRepository;
        this.membershipRepository = membershipRepository;
        this.classroomRepository = classroomRepository;
        this.userRepository = userRepository;
        this.authorizationService = authorizationService;
        this.slugService = slugService;
    }

    @Transactional
    public OrganizationResponse create(UUID userId, CreateOrganizationRequest request) {
        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.UNAUTHORIZED));
        if (!creator.isEmailVerified()) {
            throw new ApiException(ApiErrorCode.EMAIL_NOT_VERIFIED);
        }

        String slug = slugService.normalizeOrGenerate(request.slug(), request.name());
        if (organizationRepository.existsBySlug(slug)) {
            throw new ApiException(ApiErrorCode.ORGANIZATION_SLUG_EXISTS);
        }

        Organization organization;
        try {
            organization = new Organization(
                    request.name(),
                    slug,
                    request.timezone() == null ? "UTC" : request.timezone(),
                    request.countryCode());
        } catch (DateTimeException | IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR);
        }

        try {
            organizationRepository.saveAndFlush(organization);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.ORGANIZATION_SLUG_EXISTS);
        }
        membershipRepository.save(new OrganizationMembership(organization, creator, OrganizationRole.OWNER));
        return OrganizationResponse.from(organization);
    }

    @Transactional(readOnly = true)
    public List<OrganizationListItem> listMine(UUID userId) {
        return membershipRepository.findAllWithOrganizationByUserId(userId)
                .stream()
                .map(OrganizationListItem::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrganizationResponse get(UUID organizationId, UUID userId) {
        OrganizationMembership membership = authorizationService.requireMembership(organizationId, userId);
        return OrganizationResponse.from(membership.getOrganization());
    }

    @Transactional
    public OrganizationResponse update(
            UUID organizationId,
            UUID userId,
            UpdateOrganizationRequest request) {
        OrganizationMembership membership = authorizationService.requireAdministration(organizationId, userId);
        try {
            membership.getOrganization().updateDetails(
                    request.name(),
                    request.timezone(),
                    request.countryCode());
        } catch (DateTimeException | IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR);
        }
        return OrganizationResponse.from(membership.getOrganization());
    }

    @Transactional(readOnly = true)
    public OrganizationAdminSummaryResponse adminSummary(UUID organizationId, UUID userId) {
        authorizationService.requireAdministration(organizationId, userId);
        long admins = membershipRepository.countByOrganization_IdAndRoleIn(
                organizationId,
                List.of(OrganizationRole.OWNER, OrganizationRole.ADMIN));
        return new OrganizationAdminSummaryResponse(
                membershipRepository.countByOrganization_IdAndRole(organizationId, OrganizationRole.TEACHER),
                membershipRepository.countByOrganization_IdAndRole(organizationId, OrganizationRole.STUDENT),
                admins,
                classroomRepository.countByOrganization_Id(organizationId),
                membershipRepository.countByOrganization_Id(organizationId));
    }
}
