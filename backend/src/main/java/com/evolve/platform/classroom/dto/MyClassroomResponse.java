package com.evolve.platform.classroom.dto;

import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassRole;
import com.evolve.platform.classroom.ClassroomStatus;

import java.util.UUID;

public record MyClassroomResponse(
        UUID organizationId,
        String organizationName,
        UUID classId,
        String className,
        String classCode,
        ClassRole classRole,
        ClassroomStatus status) {

    public static MyClassroomResponse from(ClassMember classMember) {
        return new MyClassroomResponse(
                classMember.getOrganization().getId(),
                classMember.getOrganization().getName(),
                classMember.getClassroom().getId(),
                classMember.getClassroom().getName(),
                classMember.getClassroom().getCode(),
                classMember.getClassRole(),
                classMember.getClassroom().getStatus());
    }
}
