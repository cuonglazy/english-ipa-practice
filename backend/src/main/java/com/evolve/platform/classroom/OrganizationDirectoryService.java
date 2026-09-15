package com.evolve.platform.classroom;

import com.evolve.platform.classroom.dto.DirectoryMemberResponse;
import com.evolve.platform.common.api.PageResponse;
import com.evolve.platform.organization.OrganizationAuthorizationService;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class OrganizationDirectoryService {

    private final OrganizationAuthorizationService authorizationService;
    private final OrganizationMembershipRepository membershipRepository;

    public OrganizationDirectoryService(
            OrganizationAuthorizationService authorizationService,
            OrganizationMembershipRepository membershipRepository) {
        this.authorizationService = authorizationService;
        this.membershipRepository = membershipRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<DirectoryMemberResponse> students(
            UUID organizationId,
            UUID actorUserId,
            int page,
            int size,
            String query) {
        authorizationService.requireTeachingAccess(organizationId, actorUserId);
        return directory(organizationId, OrganizationRole.STUDENT, page, size, query);
    }

    @Transactional(readOnly = true)
    public PageResponse<DirectoryMemberResponse> teachers(
            UUID organizationId,
            UUID actorUserId,
            int page,
            int size,
            String query) {
        authorizationService.requireAdministration(organizationId, actorUserId);
        return directory(organizationId, OrganizationRole.TEACHER, page, size, query);
    }

    private PageResponse<DirectoryMemberResponse> directory(
            UUID organizationId,
            OrganizationRole role,
            int page,
            int size,
            String query) {
        PageRequest pageRequest = PageRequest.of(
                page,
                size,
                Sort.by("user.displayName").ascending().and(Sort.by("id").ascending()));
        String normalizedQuery = query == null ? "" : query.trim();
        Page<OrganizationMembership> memberships = normalizedQuery.isBlank()
                ? membershipRepository.findAllByOrganization_IdAndRole(
                        organizationId, role, pageRequest)
                : membershipRepository.searchDirectory(
                        organizationId, role, normalizedQuery, pageRequest);
        return PageResponse.from(memberships, DirectoryMemberResponse::from);
    }
}
