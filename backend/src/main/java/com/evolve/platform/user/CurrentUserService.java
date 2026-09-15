package com.evolve.platform.user;

import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.user.dto.CurrentUserResponse;
import com.evolve.platform.user.dto.MembershipSummary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class CurrentUserService {

    private final UserRepository userRepository;
    private final OrganizationMembershipRepository membershipRepository;

    public CurrentUserService(
            UserRepository userRepository,
            OrganizationMembershipRepository membershipRepository) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
    }

    @Transactional(readOnly = true)
    public CurrentUserResponse getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.UNAUTHORIZED));
        List<MembershipSummary> memberships = membershipRepository
                .findAllWithOrganizationByUserId(userId)
                .stream()
                .map(MembershipSummary::from)
                .toList();
        return CurrentUserResponse.from(user, memberships);
    }
}
