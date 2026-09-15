package com.evolve.platform.classroom;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassroomRepository extends JpaRepository<Classroom, UUID> {

    Optional<Classroom> findByOrganization_IdAndId(UUID organizationId, UUID classroomId);

    Optional<Classroom> findByOrganization_IdAndCode(UUID organizationId, String code);

    boolean existsByOrganization_IdAndCode(UUID organizationId, String code);

    Page<Classroom> findAllByOrganization_Id(UUID organizationId, Pageable pageable);

    Page<Classroom> findAllByOrganization_IdAndStatus(
            UUID organizationId,
            ClassroomStatus status,
            Pageable pageable);

    List<Classroom> findAllByOrganization_IdOrderByNameAsc(UUID organizationId);

    long countByOrganization_Id(UUID organizationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select classroom
            from Classroom classroom
            where classroom.organization.id = :organizationId and classroom.id = :classroomId
            """)
    Optional<Classroom> findByOrganizationAndIdForUpdate(
            @Param("organizationId") UUID organizationId,
            @Param("classroomId") UUID classroomId);
}
