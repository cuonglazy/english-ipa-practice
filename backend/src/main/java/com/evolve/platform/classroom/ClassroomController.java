package com.evolve.platform.classroom;

import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.classroom.dto.BulkClassStudentsRequest;
import com.evolve.platform.classroom.dto.BulkClassStudentsResponse;
import com.evolve.platform.classroom.dto.ClassMemberResponse;
import com.evolve.platform.classroom.dto.ClassMembershipRequest;
import com.evolve.platform.classroom.dto.ClassroomListItem;
import com.evolve.platform.classroom.dto.ClassroomResponse;
import com.evolve.platform.classroom.dto.CreateClassroomRequest;
import com.evolve.platform.classroom.dto.UpdateClassroomRequest;
import com.evolve.platform.common.api.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_PAGE_SIZE;

@Validated
@RestController
@RequestMapping("/api/v1/organizations/{organizationId}/classes")
public class ClassroomController {

    private final ClassroomService classroomService;

    public ClassroomController(ClassroomService classroomService) {
        this.classroomService = classroomService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ClassroomResponse create(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @Valid @RequestBody CreateClassroomRequest request) {
        return classroomService.create(organizationId, userId(jwt), request);
    }

    @GetMapping
    public PageResponse<ClassroomListItem> list(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) ClassroomStatus status) {
        return classroomService.list(organizationId, userId(jwt), page, size, status);
    }

    @GetMapping("/{classroomId}")
    public ClassroomResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId) {
        return classroomService.get(organizationId, classroomId, userId(jwt));
    }

    @PatchMapping("/{classroomId}")
    public ClassroomResponse update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @Valid @RequestBody UpdateClassroomRequest request) {
        return classroomService.update(organizationId, classroomId, userId(jwt), request);
    }

    @PostMapping("/{classroomId}/archive")
    public ClassroomResponse archive(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId) {
        return classroomService.archive(organizationId, classroomId, userId(jwt));
    }

    @GetMapping("/{classroomId}/members")
    public PageResponse<ClassMemberResponse> roster(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) ClassRole role) {
        return classroomService.roster(organizationId, classroomId, userId(jwt), page, size, role);
    }

    @PostMapping("/{classroomId}/teachers")
    @ResponseStatus(HttpStatus.CREATED)
    public ClassMemberResponse assignTeacher(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @Valid @RequestBody ClassMembershipRequest request) {
        return classroomService.assignTeacher(
                organizationId, classroomId, userId(jwt), request.userId());
    }

    @DeleteMapping("/{classroomId}/teachers/{targetUserId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeTeacher(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @PathVariable UUID targetUserId) {
        classroomService.removeTeacher(organizationId, classroomId, userId(jwt), targetUserId);
    }

    @PostMapping("/{classroomId}/students")
    @ResponseStatus(HttpStatus.CREATED)
    public ClassMemberResponse addStudent(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @Valid @RequestBody ClassMembershipRequest request) {
        return classroomService.addStudent(
                organizationId, classroomId, userId(jwt), request.userId());
    }

    @DeleteMapping("/{classroomId}/students/{targetUserId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeStudent(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @PathVariable UUID targetUserId) {
        classroomService.removeStudent(organizationId, classroomId, userId(jwt), targetUserId);
    }

    @PostMapping("/{classroomId}/students/bulk")
    public BulkClassStudentsResponse addStudents(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classroomId,
            @Valid @RequestBody BulkClassStudentsRequest request) {
        return classroomService.addStudents(organizationId, classroomId, userId(jwt), request);
    }

    private UUID userId(Jwt jwt) {
        return AuthenticatedUser.from(jwt).userId();
    }
}
