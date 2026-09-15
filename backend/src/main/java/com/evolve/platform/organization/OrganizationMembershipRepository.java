package com.evolve.platform.organization;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;

public interface OrganizationMembershipRepository extends JpaRepository<OrganizationMembership, UUID> {

    Optional<OrganizationMembership> findByOrganization_IdAndUser_Id(UUID organizationId, UUID userId);

    boolean existsByOrganization_IdAndUser_Id(UUID organizationId, UUID userId);

    List<OrganizationMembership> findAllByOrganization_Id(UUID organizationId);

    @EntityGraph(attributePaths = "user")
    Optional<OrganizationMembership> findByOrganization_IdAndId(UUID organizationId, UUID membershipId);

    @EntityGraph(attributePaths = "user")
    Page<OrganizationMembership> findAllByOrganization_Id(UUID organizationId, Pageable pageable);

    long countByOrganization_Id(UUID organizationId);

    long countByOrganization_IdAndRole(UUID organizationId, OrganizationRole role);

    long countByOrganization_IdAndRoleIn(UUID organizationId, List<OrganizationRole> roles);

    @EntityGraph(attributePaths = "user")
    Page<OrganizationMembership> findAllByOrganization_IdAndRole(
            UUID organizationId,
            OrganizationRole role,
            Pageable pageable);

    @EntityGraph(attributePaths = "user")
    @Query("""
            select membership
            from OrganizationMembership membership
            where membership.organization.id = :organizationId
              and membership.role = :role
              and (lower(membership.user.displayName) like lower(concat('%', :query, '%'))
                   or lower(membership.user.email) like lower(concat('%', :query, '%')))
            """)
    Page<OrganizationMembership> searchDirectory(
            @Param("organizationId") UUID organizationId,
            @Param("role") OrganizationRole role,
            @Param("query") String query,
            Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<OrganizationMembership> findAllByOrganization_IdAndUser_IdIn(
            UUID organizationId,
            List<UUID> userIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select membership
            from OrganizationMembership membership
            where membership.organization.id = :organizationId and membership.role = :role
            """)
    List<OrganizationMembership> findAllByOrganizationAndRoleForUpdate(
            @Param("organizationId") UUID organizationId,
            @Param("role") OrganizationRole role);

    @Query("""
            select membership
            from OrganizationMembership membership
            join fetch membership.organization organization
            where membership.user.id = :userId
            order by organization.name asc
            """)
    List<OrganizationMembership> findAllWithOrganizationByUserId(@Param("userId") UUID userId);
}
