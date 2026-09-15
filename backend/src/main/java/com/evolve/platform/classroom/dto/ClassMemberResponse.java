package com.evolve.platform.classroom.dto;

import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassRole;
import com.evolve.platform.organization.OrganizationRole;

import java.time.Instant;
import java.util.UUID;

public record ClassMemberResponse(
        UUID classMemberId,
        UUID userId,
        String displayName,
        String email,
        ClassRole classRole,
        OrganizationRole organizationRole,
        Instant joinedAt) {

    public static ClassMemberResponse from(ClassMember classMember) {
        return new ClassMemberResponse(
                classMember.getId(),
                classMember.getMembership().getUser().getId(),
                classMember.getMembership().getUser().getDisplayName(),
                classMember.getMembership().getUser().getEmail(),
                classMember.getClassRole(),
                classMember.getMembership().getRole(),
                classMember.getCreatedAt());
    }
}
