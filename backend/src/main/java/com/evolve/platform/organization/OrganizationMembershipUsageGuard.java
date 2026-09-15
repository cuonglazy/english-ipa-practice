package com.evolve.platform.organization;

import com.evolve.platform.attendance.AttendanceSessionStudentRepository;
import com.evolve.platform.classroom.ClassMemberRepository;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class OrganizationMembershipUsageGuard {

    private final ClassMemberRepository classMemberRepository;
    private final AttendanceSessionStudentRepository snapshotRepository;

    public OrganizationMembershipUsageGuard(
            ClassMemberRepository classMemberRepository,
            AttendanceSessionStudentRepository snapshotRepository) {
        this.classMemberRepository = classMemberRepository;
        this.snapshotRepository = snapshotRepository;
    }

    public void requireUnused(UUID organizationId, UUID membershipId) {
        if (classMemberRepository.existsByOrganization_IdAndMembership_Id(
                organizationId, membershipId)) {
            throw new ApiException(ApiErrorCode.CLASS_ASSIGNMENTS_EXIST);
        }
        if (snapshotRepository.existsByOrganization_IdAndStudentMembership_Id(
                organizationId, membershipId)) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_HISTORY_EXISTS);
        }
    }
}
