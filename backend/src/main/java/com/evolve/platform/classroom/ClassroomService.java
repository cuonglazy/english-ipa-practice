package com.evolve.platform.classroom;

import com.evolve.platform.classroom.dto.BulkClassStudentsRequest;
import com.evolve.platform.classroom.dto.BulkClassStudentsResponse;
import com.evolve.platform.classroom.dto.ClassMemberResponse;
import com.evolve.platform.classroom.dto.ClassroomListItem;
import com.evolve.platform.classroom.dto.ClassroomResponse;
import com.evolve.platform.classroom.dto.CreateClassroomRequest;
import com.evolve.platform.classroom.dto.MyClassroomResponse;
import com.evolve.platform.classroom.dto.UpdateClassroomRequest;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.common.api.PageResponse;
import com.evolve.platform.organization.OrganizationAuthorizationService;
import com.evolve.platform.organization.OrganizationMembership;
import com.evolve.platform.organization.OrganizationMembershipRepository;
import com.evolve.platform.organization.OrganizationRole;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_BULK_SIZE;

@Service
public class ClassroomService {

    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository classMemberRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final OrganizationAuthorizationService organizationAuthorization;
    private final ClassroomAuthorizationService classroomAuthorization;
    private final ClassroomCodeService codeService;

    public ClassroomService(
            ClassroomRepository classroomRepository,
            ClassMemberRepository classMemberRepository,
            OrganizationMembershipRepository membershipRepository,
            OrganizationAuthorizationService organizationAuthorization,
            ClassroomAuthorizationService classroomAuthorization,
            ClassroomCodeService codeService) {
        this.classroomRepository = classroomRepository;
        this.classMemberRepository = classMemberRepository;
        this.membershipRepository = membershipRepository;
        this.organizationAuthorization = organizationAuthorization;
        this.classroomAuthorization = classroomAuthorization;
        this.codeService = codeService;
    }

    @Transactional
    public ClassroomResponse create(
            UUID organizationId,
            UUID actorUserId,
            CreateClassroomRequest request) {
        OrganizationMembership actor = organizationAuthorization.requireAdministration(organizationId, actorUserId);
        validateDates(request.startDate(), request.endDate());
        boolean generated = request.code() == null || request.code().isBlank();
        String code = codeService.normalizeOrGenerate(request.code(), request.name());
        if (generated) {
            code = nextAvailableCode(organizationId, code);
        } else if (classroomRepository.existsByOrganization_IdAndCode(organizationId, code)) {
            throw new ApiException(ApiErrorCode.CLASS_CODE_EXISTS);
        }

        Classroom classroom = new Classroom(
                actor.getOrganization(),
                request.name(),
                code,
                request.description(),
                request.startDate(),
                request.endDate());
        try {
            classroomRepository.saveAndFlush(classroom);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.CLASS_CODE_EXISTS);
        }
        return ClassroomResponse.from(classroom, 0, 0);
    }

    @Transactional(readOnly = true)
    public PageResponse<ClassroomListItem> list(
            UUID organizationId,
            UUID actorUserId,
            int page,
            int size,
            ClassroomStatus status) {
        OrganizationMembership membership = organizationAuthorization.requireMembership(organizationId, actorUserId);
        PageRequest request = PageRequest.of(page, size, Sort.by("name").ascending());
        Page<ClassroomListItem> result;
        if (membership.getRole() == OrganizationRole.OWNER
                || membership.getRole() == OrganizationRole.ADMIN) {
            Page<Classroom> classrooms = status == null
                    ? classroomRepository.findAllByOrganization_Id(organizationId, request)
                    : classroomRepository.findAllByOrganization_IdAndStatus(organizationId, status, request);
            result = classrooms.map(ClassroomListItem::from);
        } else {
            PageRequest membershipRequest = PageRequest.of(
                    page, size, Sort.by("classroom.name").ascending());
            ClassRole classRole = membership.getRole() == OrganizationRole.TEACHER
                    ? ClassRole.TEACHER
                    : ClassRole.STUDENT;
            Page<ClassMember> classMemberships = status == null
                    ? classMemberRepository.findAllByOrganization_IdAndMembership_User_IdAndClassRole(
                            organizationId, actorUserId, classRole, membershipRequest)
                    : classMemberRepository.findAllByOrganization_IdAndMembership_User_IdAndClassRoleAndClassroom_Status(
                            organizationId, actorUserId, classRole, status, membershipRequest);
            result = classMemberships.map(member -> ClassroomListItem.from(member.getClassroom()));
        }
        return PageResponse.from(result, item -> item);
    }

    @Transactional(readOnly = true)
    public ClassroomResponse get(UUID organizationId, UUID classroomId, UUID actorUserId) {
        Classroom classroom = classroomAuthorization
                .requireClassAccess(organizationId, classroomId, actorUserId)
                .classroom();
        return responseWithCounts(classroom);
    }

    @Transactional
    public ClassroomResponse update(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            UpdateClassroomRequest request) {
        Classroom classroom = classroomAuthorization
                .requireClassAdmin(organizationId, classroomId, actorUserId)
                .classroom();
        String name = request.name() == null ? classroom.getName() : request.name();
        String description = request.description() == null
                ? classroom.getDescription()
                : request.description();
        LocalDate startDate = request.startDate() == null ? classroom.getStartDate() : request.startDate();
        LocalDate endDate = request.endDate() == null ? classroom.getEndDate() : request.endDate();
        validateDates(startDate, endDate);
        classroom.updateDetails(name, description, startDate, endDate);
        return responseWithCounts(classroom);
    }

    @Transactional
    public ClassroomResponse archive(UUID organizationId, UUID classroomId, UUID actorUserId) {
        Classroom classroom = classroomAuthorization
                .requireClassAdmin(organizationId, classroomId, actorUserId)
                .classroom();
        classroom.archive();
        return responseWithCounts(classroom);
    }

    @Transactional
    public ClassMemberResponse assignTeacher(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            UUID targetUserId) {
        classroomAuthorization.requireClassAdmin(organizationId, classroomId, actorUserId);
        Classroom classroom = lockActiveClassroom(organizationId, classroomId);
        OrganizationMembership target = eligibleMembership(
                organizationId, targetUserId, OrganizationRole.TEACHER);
        return addClassMember(classroom, target, ClassRole.TEACHER);
    }

    @Transactional
    public void removeTeacher(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            UUID targetUserId) {
        classroomAuthorization.requireClassAdmin(organizationId, classroomId, actorUserId);
        removeClassMember(organizationId, classroomId, targetUserId, ClassRole.TEACHER);
    }

    @Transactional
    public ClassMemberResponse addStudent(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            UUID targetUserId) {
        classroomAuthorization.requireStudentManagement(organizationId, classroomId, actorUserId);
        Classroom classroom = lockActiveClassroom(organizationId, classroomId);
        OrganizationMembership target = eligibleMembership(
                organizationId, targetUserId, OrganizationRole.STUDENT);
        return addClassMember(classroom, target, ClassRole.STUDENT);
    }

    @Transactional
    public void removeStudent(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            UUID targetUserId) {
        classroomAuthorization.requireStudentManagement(organizationId, classroomId, actorUserId);
        removeClassMember(organizationId, classroomId, targetUserId, ClassRole.STUDENT);
    }

    @Transactional
    public BulkClassStudentsResponse addStudents(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            BulkClassStudentsRequest request) {
        classroomAuthorization.requireStudentManagement(organizationId, classroomId, actorUserId);
        if (request.userIds().size() > MAX_BULK_SIZE) {
            throw new ApiException(ApiErrorCode.BULK_LIMIT_EXCEEDED);
        }
        Classroom classroom = lockActiveClassroom(organizationId, classroomId);
        List<UUID> uniqueIds = request.userIds().stream().distinct().toList();
        Map<UUID, OrganizationMembership> memberships = new HashMap<>();
        membershipRepository.findAllByOrganization_IdAndUser_IdIn(organizationId, uniqueIds)
                .forEach(membership -> memberships.put(membership.getUser().getId(), membership));
        Set<UUID> alreadyAssigned = new HashSet<>();
        classMemberRepository
                .findAllByOrganization_IdAndClassroom_IdAndMembership_User_IdInAndClassRole(
                        organizationId, classroomId, uniqueIds, ClassRole.STUDENT)
                .forEach(member -> alreadyAssigned.add(member.getMembership().getUser().getId()));

        List<ClassMember> additions = new ArrayList<>();
        Set<UUID> acceptedInRequest = new HashSet<>();
        int alreadyMembers = 0;
        int invalidUsers = 0;
        for (UUID userId : request.userIds()) {
            OrganizationMembership membership = memberships.get(userId);
            if (membership == null || membership.getRole() != OrganizationRole.STUDENT) {
                invalidUsers++;
            } else if (alreadyAssigned.contains(userId) || !acceptedInRequest.add(userId)) {
                alreadyMembers++;
            } else {
                additions.add(new ClassMember(
                        classroom.getOrganization(), classroom, membership, ClassRole.STUDENT));
            }
        }
        classMemberRepository.saveAll(additions);
        classMemberRepository.flush();
        return new BulkClassStudentsResponse(additions.size(), alreadyMembers, invalidUsers);
    }

    @Transactional(readOnly = true)
    public PageResponse<ClassMemberResponse> roster(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            int page,
            int size,
            ClassRole role) {
        classroomAuthorization.requireRosterAccess(organizationId, classroomId, actorUserId);
        PageRequest request = PageRequest.of(page, size, Sort.by("createdAt").ascending());
        Page<ClassMember> members = role == null
                ? classMemberRepository.findAllByOrganization_IdAndClassroom_Id(
                        organizationId, classroomId, request)
                : classMemberRepository.findAllByOrganization_IdAndClassroom_IdAndClassRole(
                        organizationId, classroomId, role, request);
        return PageResponse.from(members, ClassMemberResponse::from);
    }

    @Transactional(readOnly = true)
    public List<MyClassroomResponse> myClasses(UUID userId) {
        return classMemberRepository.findAllWithClassroomByUserId(userId)
                .stream()
                .map(MyClassroomResponse::from)
                .toList();
    }

    private Classroom lockActiveClassroom(UUID organizationId, UUID classroomId) {
        Classroom classroom = classroomRepository.findByOrganizationAndIdForUpdate(organizationId, classroomId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.CLASS_NOT_FOUND));
        if (classroom.isArchived()) {
            throw new ApiException(ApiErrorCode.CLASS_ARCHIVED);
        }
        return classroom;
    }

    private OrganizationMembership eligibleMembership(
            UUID organizationId,
            UUID userId,
            OrganizationRole requiredRole) {
        OrganizationMembership membership = membershipRepository
                .findByOrganization_IdAndUser_Id(organizationId, userId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.USER_NOT_ORGANIZATION_MEMBER));
        if (membership.getRole() != requiredRole) {
            throw new ApiException(ApiErrorCode.USER_NOT_ELIGIBLE_FOR_CLASS_ROLE);
        }
        return membership;
    }

    private ClassMemberResponse addClassMember(
            Classroom classroom,
            OrganizationMembership membership,
            ClassRole classRole) {
        UUID organizationId = classroom.getOrganization().getId();
        if (classMemberRepository.existsByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
                organizationId,
                classroom.getId(),
                membership.getUser().getId(),
                classRole)) {
            throw new ApiException(ApiErrorCode.CLASS_MEMBER_ALREADY_EXISTS);
        }
        try {
            ClassMember classMember = classMemberRepository.saveAndFlush(new ClassMember(
                    classroom.getOrganization(), classroom, membership, classRole));
            return ClassMemberResponse.from(classMember);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.CLASS_MEMBER_ALREADY_EXISTS);
        }
    }

    private void removeClassMember(
            UUID organizationId,
            UUID classroomId,
            UUID targetUserId,
            ClassRole classRole) {
        classMemberRepository
                .findByOrganization_IdAndClassroom_IdAndMembership_User_IdAndClassRole(
                        organizationId, classroomId, targetUserId, classRole)
                .ifPresent(classMemberRepository::delete);
    }

    private ClassroomResponse responseWithCounts(Classroom classroom) {
        UUID organizationId = classroom.getOrganization().getId();
        UUID classroomId = classroom.getId();
        return ClassroomResponse.from(
                classroom,
                classMemberRepository.countByOrganization_IdAndClassroom_IdAndClassRole(
                        organizationId, classroomId, ClassRole.TEACHER),
                classMemberRepository.countByOrganization_IdAndClassroom_IdAndClassRole(
                        organizationId, classroomId, ClassRole.STUDENT));
    }

    private String nextAvailableCode(UUID organizationId, String base) {
        if (!classroomRepository.existsByOrganization_IdAndCode(organizationId, base)) {
            return base;
        }
        for (int suffix = 2; suffix <= 999; suffix++) {
            String candidate = codeService.withSuffix(base, suffix);
            if (!classroomRepository.existsByOrganization_IdAndCode(organizationId, candidate)) {
                return candidate;
            }
        }
        throw new ApiException(ApiErrorCode.CLASS_CODE_EXISTS);
    }

    private void validateDates(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new ApiException(ApiErrorCode.INVALID_CLASS_DATES);
        }
    }
}
