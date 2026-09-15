package com.evolve.platform.attendance;

import com.evolve.platform.attendance.dto.AttendanceHistoryItem;
import com.evolve.platform.auth.AuthenticatedUser;
import com.evolve.platform.common.api.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

import static com.evolve.platform.common.api.ApiLimits.MAX_PAGE_SIZE;

@Validated
@RestController
@RequestMapping("/api/v1/users/me/attendance")
public class CurrentUserAttendanceController {

    private final AttendanceQueryService queryService;

    public CurrentUserAttendanceController(AttendanceQueryService queryService) {
        this.queryService = queryService;
    }

    @GetMapping
    public PageResponse<AttendanceHistoryItem> history(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) LocalDate fromDate,
            @RequestParam(required = false) LocalDate toDate) {
        return queryService.myHistory(
                AuthenticatedUser.from(jwt).userId(), page, size, fromDate, toDate);
    }
}
