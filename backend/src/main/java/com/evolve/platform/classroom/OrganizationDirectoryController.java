package com.evolve.platform.classroom;

import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.classroom.dto.DirectoryMemberResponse;
import com.evolve.platform.common.api.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_PAGE_SIZE;

@Validated
@RestController
@RequestMapping("/api/v1/organizations/{organizationId}")
public class OrganizationDirectoryController {

    private final OrganizationDirectoryService directoryService;

    public OrganizationDirectoryController(OrganizationDirectoryService directoryService) {
        this.directoryService = directoryService;
    }

    @GetMapping("/students")
    public PageResponse<DirectoryMemberResponse> students(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) @Size(max = 80) String query) {
        return directoryService.students(
                organizationId, AuthenticatedUser.from(jwt).userId(), page, size, query);
    }

    @GetMapping("/teachers")
    public PageResponse<DirectoryMemberResponse> teachers(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) @Size(max = 80) String query) {
        return directoryService.teachers(
                organizationId, AuthenticatedUser.from(jwt).userId(), page, size, query);
    }
}
