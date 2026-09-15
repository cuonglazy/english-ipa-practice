package com.evolve.platform.organization.dto;

import com.evolve.platform.organization.OrganizationRole;
import jakarta.validation.constraints.NotNull;

public record UpdateMemberRoleRequest(
        @NotNull(message = "Role is required.")
        OrganizationRole role) {
}
