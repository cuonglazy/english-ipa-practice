package com.evolve.platform.organization.dto;

public record OrganizationAdminSummaryResponse(
        long teachers,
        long students,
        long admins,
        long classes,
        long activeMembers) {
}
