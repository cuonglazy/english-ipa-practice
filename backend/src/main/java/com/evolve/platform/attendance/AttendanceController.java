package com.evolve.platform.attendance;

import com.evolve.platform.attendance.dto.AttendanceRecordResponse;
import com.evolve.platform.attendance.dto.AttendanceRosterItem;
import com.evolve.platform.attendance.dto.AttendanceSessionListItem;
import com.evolve.platform.attendance.dto.AttendanceSessionResponse;
import com.evolve.platform.attendance.dto.BulkAttendanceRequest;
import com.evolve.platform.attendance.dto.BulkAttendanceResponse;
import com.evolve.platform.attendance.dto.ClassAttendanceSummaryResponse;
import com.evolve.platform.attendance.dto.CreateAttendanceSessionRequest;
import com.evolve.platform.attendance.dto.MarkAttendanceRequest;
import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.common.api.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_PAGE_SIZE;

@Validated
@RestController
@RequestMapping("/api/v1/organizations/{organizationId}/classes/{classId}/attendance")
public class AttendanceController {

    private final AttendanceSessionService sessionService;
    private final AttendanceRecordService recordService;
    private final AttendanceQueryService queryService;

    public AttendanceController(
            AttendanceSessionService sessionService,
            AttendanceRecordService recordService,
            AttendanceQueryService queryService) {
        this.sessionService = sessionService;
        this.recordService = recordService;
        this.queryService = queryService;
    }

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public AttendanceSessionResponse createSession(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @Valid @RequestBody CreateAttendanceSessionRequest request) {
        return sessionService.create(organizationId, classId, userId(jwt), request);
    }

    @GetMapping("/sessions")
    public PageResponse<AttendanceSessionListItem> listSessions(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) LocalDate fromDate,
            @RequestParam(required = false) LocalDate toDate,
            @RequestParam(required = false) AttendanceSessionStatus status) {
        return sessionService.list(
                organizationId, classId, userId(jwt), page, size, fromDate, toDate, status);
    }

    @GetMapping("/sessions/{sessionId}")
    public AttendanceSessionResponse sessionDetail(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId) {
        return sessionService.get(organizationId, classId, sessionId, userId(jwt));
    }

    @PutMapping("/sessions/{sessionId}/records/{studentId}")
    public AttendanceRecordResponse markStudent(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId,
            @PathVariable UUID studentId,
            @Valid @RequestBody MarkAttendanceRequest request) {
        return recordService.mark(
                organizationId, classId, sessionId, studentId, userId(jwt), request);
    }

    @PutMapping("/sessions/{sessionId}/records")
    public BulkAttendanceResponse markStudents(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId,
            @Valid @RequestBody BulkAttendanceRequest request) {
        return recordService.markBulk(
                organizationId, classId, sessionId, userId(jwt), request);
    }

    @GetMapping("/sessions/{sessionId}/roster")
    public PageResponse<AttendanceRosterItem> roster(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size) {
        return queryService.roster(
                organizationId, classId, sessionId, userId(jwt), page, size);
    }

    @PostMapping("/sessions/{sessionId}/finalize")
    public AttendanceSessionResponse finalizeSession(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId) {
        return sessionService.finalizeSession(
                organizationId, classId, sessionId, userId(jwt));
    }

    @PostMapping("/sessions/{sessionId}/reopen")
    public AttendanceSessionResponse reopenSession(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId,
            @PathVariable UUID sessionId) {
        return sessionService.reopen(organizationId, classId, sessionId, userId(jwt));
    }

    @GetMapping("/summary")
    public ClassAttendanceSummaryResponse classSummary(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID organizationId,
            @PathVariable UUID classId) {
        return queryService.classSummary(organizationId, classId, userId(jwt));
    }

    private UUID userId(Jwt jwt) {
        return AuthenticatedUser.from(jwt).userId();
    }
}
