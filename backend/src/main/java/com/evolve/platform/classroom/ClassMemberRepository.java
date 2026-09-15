package com.evolve.platform.classroom;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassMemberRepository extends JpaRepository<ClassMember, UUID> {

    Optional<ClassMember> findByOrganization_IdAndClassroom_IdAndMembership_Id(
            UUID organizationId,
            UUID classroomId,
            UUID membershipId);

    List<ClassMember> findAllByOrganization_IdAndClassroom_Id(UUID organizationId, UUID classroomId);

    Optional<ClassMember> findByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
            UUID organizationId,
            UUID classroomId,
            UUID userId,
            ClassRole classRole);

    boolean existsByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
            UUID organizationId,
            UUID classroomId,
            UUID userId,
            ClassRole classRole);

    boolean existsByOrganization_IdAndMembership_Id(UUID organizationId, UUID membershipId);

    @EntityGraph(attributePaths = {"membership", "membership.user"})
    Page<ClassMember> findAllByOrganization_IdAndClassroom_Id(
            UUID organizationId,
            UUID classroomId,
            Pageable pageable);

    @EntityGraph(attributePaths = {"membership", "membership.user"})
    Page<ClassMember> findAllByOrganization_IdAndClassroom_IdAndClassRole(
            UUID organizationId,
            UUID classroomId,
            ClassRole classRole,
            Pageable pageable);

    @EntityGraph(attributePaths = {"classroom", "classroom.organization"})
    Page<ClassMember> findAllByOrganization_IdAndMembership_User_IdAndClassRole(
            UUID organizationId,
            UUID userId,
            ClassRole classRole,
            Pageable pageable);

    @EntityGraph(attributePaths = {"classroom", "classroom.organization"})
    Page<ClassMember> findAllByOrganization_IdAndMembership_User_IdAndClassRoleAndClassroom_Status(
            UUID organizationId,
            UUID userId,
            ClassRole classRole,
            ClassroomStatus status,
            Pageable pageable);

    @EntityGraph(attributePaths = {"membership", "membership.user"})
    List<ClassMember> findAllByOrganization_IdAndClassroom_IdAndMembership_User_IdInAndClassRole(
            UUID organizationId,
            UUID classroomId,
            List<UUID> userIds,
            ClassRole classRole);

    @EntityGraph(attributePaths = {"membership", "membership.user"})
    List<ClassMember> findAllByOrganization_IdAndClassroom_IdAndClassRoleOrderByCreatedAtAsc(
            UUID organizationId,
            UUID classroomId,
            ClassRole classRole);

    long countByOrganization_IdAndClassroom_IdAndClassRole(
            UUID organizationId,
            UUID classroomId,
            ClassRole classRole);

    @Query("""
            select classMember
            from ClassMember classMember
            join fetch classMember.classroom classroom
            join fetch classroom.organization
            join fetch classMember.membership membership
            where membership.user.id = :userId
            order by classroom.name asc
            """)
    List<ClassMember> findAllWithClassroomByUserId(@Param("userId") UUID userId);
}
