package com.evolve.platform.organization;

import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.organization.dto.AcceptInvitationRequest;
import com.evolve.platform.organization.dto.OrganizationMemberResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/organization-invitations")
public class OrganizationInvitationController {

    private final OrganizationInvitationService invitationService;

    public OrganizationInvitationController(OrganizationInvitationService invitationService) {
        this.invitationService = invitationService;
    }

    @PostMapping("/accept")
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizationMemberResponse accept(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody AcceptInvitationRequest request) {
        return invitationService.accept(AuthenticatedUser.from(jwt).userId(), request.token());
    }
}
