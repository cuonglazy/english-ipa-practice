package com.evolve.platform.classroom;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.organization.OrganizationAuthorizationService;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationRole;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ClassroomAuthorizationService {

    private final OrganizationAuthorizationService organizationAuthorization;
    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository classMemberRepository;

    public ClassroomAuthorizationService(
            OrganizationAuthorizationService organizationAuthorization,
            ClassroomRepository classroomRepository,
            ClassMemberRepository classMemberRepository) {
        this.organizationAuthorization = organizationAuthorization;
        this.classroomRepository = classroomRepository;
        this.classMemberRepository = classMemberRepository;
    }

    public ClassroomAccess requireClassAdmin(UUID organizationId, UUID classroomId, UUID userId) {
        OrganizationMembership membership = organizationAuthorization.requireAdministration(organizationId, userId);
        return new ClassroomAccess(membership, requireClassroom(organizationId, classroomId));
    }

    public ClassroomAccess requireClassAccess(UUID organizationId, UUID classroomId, UUID userId) {
        OrganizationMembership membership = organizationAuthorization.requireMembership(organizationId, userId);
        Classroom classroom = requireClassroom(organizationId, classroomId);
        if (membership.getRole() == OrganizationRole.OWNER
                || membership.getRole() == OrganizationRole.ADMIN) {
            return new ClassroomAccess(membership, classroom);
        }
        ClassRole expectedRole = classRoleFor(membership.getRole());
        if (!classMemberRepository.existsByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
                organizationId,
                classroomId,
                userId,
                expectedRole)) {
            if (expectedRole == ClassRole.TEACHER) {
                throw new ApiException(ApiErrorCode.NOT_ASSIGNED_TEACHER);
            }
            throw new ApiException(ApiErrorCode.FORBIDDEN);
        }
        return new ClassroomAccess(membership, classroom);
    }

    public ClassroomAccess requireRosterAccess(UUID organizationId, UUID classroomId, UUID userId) {
        OrganizationMembership membership = organizationAuthorization.requireMembership(organizationId, userId);
        Classroom classroom = requireClassroom(organizationId, classroomId);
        if (membership.getRole() == OrganizationRole.OWNER
                || membership.getRole() == OrganizationRole.ADMIN) {
            return new ClassroomAccess(membership, classroom);
        }
        if (membership.getRole() != OrganizationRole.TEACHER
                || !classMemberRepository.existsByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
                organizationId,
                classroomId,
                userId,
                ClassRole.TEACHER)) {
            if (membership.getRole() == OrganizationRole.TEACHER) {
                throw new ApiException(ApiErrorCode.NOT_ASSIGNED_TEACHER);
            }
            throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
        }
        return new ClassroomAccess(membership, classroom);
    }

    public ClassroomAccess requireStudentManagement(UUID organizationId, UUID classroomId, UUID userId) {
        return requireRosterAccess(organizationId, classroomId, userId);
    }

    private Classroom requireClassroom(UUID organizationId, UUID classroomId) {
        return classroomRepository.findByOrganization_IdAndId(organizationId, classroomId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.CLASS_NOT_FOUND));
    }

    private ClassRole classRoleFor(OrganizationRole role) {
        return switch (role) {
            case TEACHER -> ClassRole.TEACHER;
            case STUDENT -> ClassRole.STUDENT;
            default -> throw new ApiException(ApiErrorCode.INVALID_CLASS_ROLE);
        };
    }

    public record ClassroomAccess(OrganizationMembership membership, Classroom classroom) {
    }
}
