package com.evolve.platform.attendance;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, UUID> {

    @EntityGraph(attributePaths = {"snapshotStudent", "snapshotStudent.studentUser", "markedBy"})
    Optional<AttendanceRecord> findByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_Id(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID studentUserId);

    @EntityGraph(attributePaths = {"snapshotStudent", "snapshotStudent.studentUser", "markedBy"})
    List<AttendanceRecord> findAllByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_IdIn(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            List<UUID> studentUserIds);
}
