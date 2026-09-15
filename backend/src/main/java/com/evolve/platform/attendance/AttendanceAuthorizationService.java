package com.evolve.platform.attendance;

import com.evolve.platform.classroom.ClassroomAuthorizationService;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.organization.OrganizationAuthorizationService;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRole;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class AttendanceAuthorizationService {

    private final ClassroomAuthorizationService classroomAuthorization;
    private final OrganizationAuthorizationService organizationAuthorization;
    private final OrganizationMembershipRepository membershipRepository;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceSessionStudentRepository snapshotRepository;

    public AttendanceAuthorizationService(
            ClassroomAuthorizationService classroomAuthorization,
            OrganizationAuthorizationService organizationAuthorization,
            OrganizationMembershipRepository membershipRepository,
            AttendanceSessionRepository sessionRepository,
            AttendanceSessionStudentRepository snapshotRepository) {
        this.classroomAuthorization = classroomAuthorization;
        this.organizationAuthorization = organizationAuthorization;
        this.membershipRepository = membershipRepository;
        this.sessionRepository = sessionRepository;
        this.snapshotRepository = snapshotRepository;
    }

    public ClassroomAuthorizationService.ClassroomAccess requireManager(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId) {
        return classroomAuthorization.requireRosterAccess(organizationId, classroomId, actorUserId);
    }

    public ClassroomAuthorizationService.ClassroomAccess requireReopenAdministrator(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId) {
        ClassroomAuthorizationService.ClassroomAccess access = classroomAuthorization
                .requireClassAccess(organizationId, classroomId, actorUserId);
        if (access.membership().getRole() != OrganizationRole.OWNER
                && access.membership().getRole() != OrganizationRole.ADMIN) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_REOPEN_FORBIDDEN);
        }
        return access;
    }

    public AttendanceSession requireSession(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId) {
        return sessionRepository.findByOrganization_IdAndClassroom_IdAndId(
                        organizationId, classroomId, sessionId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.ATTENDANCE_SESSION_NOT_FOUND));
    }

    public AttendanceSession requireSessionForUpdate(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId) {
        return sessionRepository.findScopedForUpdate(organizationId, classroomId, sessionId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.ATTENDANCE_SESSION_NOT_FOUND));
    }

    public StudentHistoryAccess requireStudentHistoryAccess(
            UUID organizationId,
            UUID studentUserId,
            UUID actorUserId) {
        OrganizationMembership actor = organizationAuthorization.requireMembership(
                organizationId, actorUserId);
        membershipRepository
                .findByOrganization_IdAndUser_Id(organizationId, studentUserId)
                .filter(membership -> membership.getRole() == OrganizationRole.STUDENT)
                .orElseThrow(() -> new ApiException(ApiErrorCode.USER_NOT_ORGANIZATION_MEMBER));
        if (actor.getRole() == OrganizationRole.OWNER
                || actor.getRole() == OrganizationRole.ADMIN) {
            return new StudentHistoryAccess(null);
        }
        if (actor.getRole() == OrganizationRole.TEACHER
                && snapshotRepository.countHistoryVisibleToTeacher(
                        organizationId, studentUserId, actorUserId) > 0) {
            return new StudentHistoryAccess(actorUserId);
        }
        if (actor.getRole() == OrganizationRole.TEACHER) {
            throw new ApiException(ApiErrorCode.NOT_ASSIGNED_TEACHER);
        }
        throw new ApiException(ApiErrorCode.INSUFFICIENT_ORGANIZATION_ROLE);
    }

    public record StudentHistoryAccess(UUID teacherUserId) {

        public boolean restrictedToAssignedClasses() {
            return teacherUserId != null;
        }
    }
}
