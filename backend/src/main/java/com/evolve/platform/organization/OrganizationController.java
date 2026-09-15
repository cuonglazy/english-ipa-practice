package com.evolve.platform.organization;

import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.common.api.PageResponse;
import com.evolve.platform.organization.dto.CreateInvitationRequest;
import com.evolve.platform.organization.dto.CreateOrganizationRequest;
import com.evolve.platform.organization.dto.OrganizationAdminSummaryResponse;
import com.evolve.platform.organization.dto.OrganizationInvitationResponse;
import com.evolve.platform.organization.dto.OrganizationListItem;
import com.evolve.platform.organization.dto.OrganizationMemberResponse;
import com.evolve.platform.organization.dto.OrganizationResponse;
import com.evolve.platform.organization.dto.UpdateMemberRoleRequest;
import com.evolve.platform.organization.dto.UpdateOrganizationRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_PAGE_SIZE;

@Validated
@RestController
@RequestMapping("/api/v1/organizations")
public class OrganizationController {

    private final OrganizationService organizationService;
    private final OrganizationMemberService memberService;
    private final OrganizationInvitationService invitationService;

    public OrganizationController(
            OrganizationService organizationService,
            OrganizationMemberService memberService,
            OrganizationInvitationService invitationService) {
        this.organizationService = organizationService;
        this.memberService = memberService;
        this.invitationService = invitationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizationResponse create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateOrganizationRequest request) {
        return organizationService.create(userId(jwt), request);
    }

    @GetMapping
    public List<OrganizationListItem> listMine(@AuthenticationPrincipal Jwt jwt) {
        return organizationService.listMine(userId(jwt));
    }

    @GetMapping("/{organizationId}")
    public OrganizationResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId) {
        return organizationService.get(organizationId, userId(jwt));
    }

    @PatchMapping("/{organizationId}")
    public OrganizationResponse update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @Valid @RequestBody UpdateOrganizationRequest request) {
        return organizationService.update(organizationId, userId(jwt), request);
    }

    @GetMapping("/{organizationId}/members")
    public PageResponse<OrganizationMemberResponse> listMembers(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size) {
        return memberService.list(organizationId, userId(jwt), page, size);
    }

    @PatchMapping("/{organizationId}/members/{membershipId}")
    public OrganizationMemberResponse updateMemberRole(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID membershipId,
            @Valid @RequestBody UpdateMemberRoleRequest request) {
        return memberService.updateRole(organizationId, userId(jwt), membershipId, request.role());
    }

    @DeleteMapping("/{organizationId}/members/{membershipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID membershipId) {
        memberService.remove(organizationId, userId(jwt), membershipId);
    }

    @PostMapping("/{organizationId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizationInvitationResponse invite(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @Valid @RequestBody CreateInvitationRequest request) {
        return invitationService.invite(organizationId, userId(jwt), request);
    }

    @GetMapping("/{organizationId}/invitations")
    public PageResponse<OrganizationInvitationResponse> listInvitations(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size) {
        return invitationService.list(organizationId, userId(jwt), page, size);
    }

    @DeleteMapping("/{organizationId}/invitations/{invitationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeInvitation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID invitationId) {
        invitationService.revoke(organizationId, userId(jwt), invitationId);
    }

    @GetMapping("/{organizationId}/admin/summary")
    public OrganizationAdminSummaryResponse adminSummary(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId) {
        return organizationService.adminSummary(organizationId, userId(jwt));
    }

    private static UUID userId(Jwt jwt) {
        return AuthenticatedUser.from(jwt).userId();
    }
}
