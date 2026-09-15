package com.evolve.platform.attendance;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, UUID> {

    boolean existsByOrganization_IdAndClassroom_IdAndSessionDate(
            UUID organizationId,
            UUID classroomId,
            LocalDate sessionDate);

    @EntityGraph(attributePaths = "createdBy")
    Optional<AttendanceSession> findByOrganization_IdAndClassroom_IdAndId(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = "createdBy")
    @Query("""
            select session
            from AttendanceSession session
            where session.organization.id = :organizationId
              and session.classroom.id = :classroomId
              and session.id = :sessionId
            """)
    Optional<AttendanceSession> findScopedForUpdate(
            @Param("organizationId") UUID organizationId,
            @Param("classroomId") UUID classroomId,
            @Param("sessionId") UUID sessionId);

    @EntityGraph(attributePaths = "createdBy")
    Page<AttendanceSession> findAllByOrganization_IdAndClassroom_IdAndSessionDateBetween(
            UUID organizationId,
            UUID classroomId,
            LocalDate fromDate,
            LocalDate toDate,
            Pageable pageable);

    @EntityGraph(attributePaths = "createdBy")
    Page<AttendanceSession> findAllByOrganization_IdAndClassroom_IdAndSessionDateBetweenAndStatus(
            UUID organizationId,
            UUID classroomId,
            LocalDate fromDate,
            LocalDate toDate,
            AttendanceSessionStatus status,
            Pageable pageable);

    long countByOrganization_IdAndClassroom_Id(UUID organizationId, UUID classroomId);
}
