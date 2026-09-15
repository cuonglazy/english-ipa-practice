package com.evolve.platform.organization;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface OrganizationInvitationRepository extends JpaRepository<OrganizationInvitation, UUID> {

    @EntityGraph(attributePaths = "invitedBy")
    Page<OrganizationInvitation> findAllByOrganization_Id(UUID organizationId, Pageable pageable);

    Optional<OrganizationInvitation> findByOrganization_IdAndId(UUID organizationId, UUID invitationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select invitation
            from OrganizationInvitation invitation
            join fetch invitation.organization
            where invitation.tokenHash = :tokenHash
            """)
    Optional<OrganizationInvitation> findByTokenHashForUpdate(@Param("tokenHash") String tokenHash);
}
