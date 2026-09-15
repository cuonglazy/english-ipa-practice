package com.evolve.platform.attendance;

import com.evolve.platform.attendance.AttendanceAuthorizationService.StudentHistoryAccess;
import com.evolve.platform.attendance.dto.AttendanceHistoryItem;
import com.evolve.platform.attendance.dto.AttendanceRosterItem;
import com.evolve.platform.attendance.dto.ClassAttendanceSummaryResponse;
import com.evolve.platform.attendance.dto.StudentAttendanceSummaryResponse;
import com.evolve.platform.common.api.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class AttendanceQueryService {

    private final AttendanceAuthorizationService authorization;
    private final AttendanceSessionStudentRepository snapshotRepository;
    private final AttendanceMetricsService metricsService;

    public AttendanceQueryService(
            AttendanceAuthorizationService authorization,
            AttendanceSessionStudentRepository snapshotRepository,
            AttendanceMetricsService metricsService) {
        this.authorization = authorization;
        this.snapshotRepository = snapshotRepository;
        this.metricsService = metricsService;
    }

    public PageResponse<AttendanceRosterItem> roster(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID actorUserId,
            int page,
            int size) {
        authorization.requireManager(organizationId, classroomId, actorUserId);
        authorization.requireSession(organizationId, classroomId, sessionId);
        Page<AttendanceSessionStudentRepository.AttendanceRosterView> roster =
                snapshotRepository.findRoster(
                        organizationId,
                        classroomId,
                        sessionId,
                        PageRequest.of(page, size));
        return PageResponse.from(roster, AttendanceRosterItem::from);
    }

    public ClassAttendanceSummaryResponse classSummary(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId) {
        authorization.requireManager(organizationId, classroomId, actorUserId);
        return metricsService.classSummary(organizationId, classroomId);
    }

    public PageResponse<AttendanceHistoryItem> studentHistory(
            UUID organizationId,
            UUID studentUserId,
            UUID actorUserId,
            int page,
            int size,
            LocalDate fromDate,
            LocalDate toDate) {
        StudentHistoryAccess access = authorization.requireStudentHistoryAccess(
                organizationId, studentUserId, actorUserId);
        AttendanceSessionService.DateRange dates = AttendanceSessionService.dateRange(fromDate, toDate);
        Page<AttendanceSessionStudentRepository.AttendanceHistoryView> history =
                access.restrictedToAssignedClasses()
                        ? snapshotRepository.findStudentHistoryForTeacher(
                                organizationId,
                                studentUserId,
                                access.teacherUserId(),
                                dates.from(),
                                dates.to(),
                                PageRequest.of(page, size))
                        : snapshotRepository.findStudentHistory(
                                organizationId,
                                studentUserId,
                                dates.from(),
                                dates.to(),
                                PageRequest.of(page, size));
        return PageResponse.from(history, AttendanceHistoryItem::from);
    }

    public PageResponse<AttendanceHistoryItem> myHistory(
            UUID userId,
            int page,
            int size,
            LocalDate fromDate,
            LocalDate toDate) {
        AttendanceSessionService.DateRange dates = AttendanceSessionService.dateRange(fromDate, toDate);
        Page<AttendanceSessionStudentRepository.AttendanceHistoryView> history =
                snapshotRepository.findMyHistory(
                        userId, dates.from(), dates.to(), PageRequest.of(page, size));
        return PageResponse.from(history, AttendanceHistoryItem::from);
    }

    public StudentAttendanceSummaryResponse studentSummary(
            UUID organizationId,
            UUID studentUserId,
            UUID actorUserId) {
        StudentHistoryAccess access = authorization.requireStudentHistoryAccess(
                organizationId, studentUserId, actorUserId);
        return metricsService.studentSummary(
                organizationId, studentUserId, access.teacherUserId());
    }
}
