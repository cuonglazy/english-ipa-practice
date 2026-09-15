package com.evolve.platform.attendance;

import com.evolve.platform.attendance.dto.AttendanceSessionListItem;
import com.evolve.platform.attendance.dto.AttendanceSessionResponse;
import com.evolve.platform.attendance.dto.CreateAttendanceSessionRequest;
import com.evolve.platform.classroom.ClassMember;
import com.evolve.platform.classroom.ClassMemberRepository;
import com.evolve.platform.classroom.ClassRole;
import com.evolve.platform.classroom.Classroom;
import com.evolve.platform.classroom.ClassroomAuthorizationService.ClassroomAccess;
import com.evolve.platform.classroom.ClassroomRepository;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.common.api.PageResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class AttendanceSessionService {

    private static final LocalDate MIN_DATE = LocalDate.of(1, 1, 1);
    private static final LocalDate MAX_DATE = LocalDate.of(9999, 12, 31);

    private final AttendanceAuthorizationService authorization;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceSessionStudentRepository snapshotRepository;
    private final ClassroomRepository classroomRepository;
    private final ClassMemberRepository classMemberRepository;
    private final AttendanceMetricsService metricsService;

    public AttendanceSessionService(
            AttendanceAuthorizationService authorization,
            AttendanceSessionRepository sessionRepository,
            AttendanceSessionStudentRepository snapshotRepository,
            ClassroomRepository classroomRepository,
            ClassMemberRepository classMemberRepository,
            AttendanceMetricsService metricsService) {
        this.authorization = authorization;
        this.sessionRepository = sessionRepository;
        this.snapshotRepository = snapshotRepository;
        this.classroomRepository = classroomRepository;
        this.classMemberRepository = classMemberRepository;
        this.metricsService = metricsService;
    }

    @Transactional
    public AttendanceSessionResponse create(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            CreateAttendanceSessionRequest request) {
        ClassroomAccess access = authorization.requireManager(
                organizationId, classroomId, actorUserId);
        Classroom classroom = classroomRepository.findByOrganizationAndIdForUpdate(
                        organizationId, classroomId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.CLASS_NOT_FOUND));
        if (classroom.isArchived()) {
            throw new ApiException(ApiErrorCode.CLASS_ARCHIVED);
        }
        if (sessionRepository.existsByOrganization_IdAndClassroom_IdAndSessionDate(
                organizationId, classroomId, request.sessionDate())) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_SESSION_ALREADY_EXISTS);
        }
        AttendanceSession session = new AttendanceSession(
                classroom.getOrganization(),
                classroom,
                request.sessionDate(),
                request.title(),
                request.note(),
                access.membership().getUser());
        try {
            sessionRepository.saveAndFlush(session);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_SESSION_ALREADY_EXISTS);
        }

        List<ClassMember> currentStudents = classMemberRepository
                .findAllByOrganization_IdAndClassroom_IdAndClassRoleOrderByCreatedAtAsc(
                        organizationId, classroomId, ClassRole.STUDENT);
        List<AttendanceSessionStudent> snapshot = currentStudents.stream()
                .map(classMember -> new AttendanceSessionStudent(session, classMember))
                .toList();
        snapshotRepository.saveAll(snapshot);
        snapshotRepository.flush();
        return AttendanceSessionResponse.from(
                session, 0, 0, 0, 0, snapshot.size(), snapshot.size());
    }

    @Transactional(readOnly = true)
    public PageResponse<AttendanceSessionListItem> list(
            UUID organizationId,
            UUID classroomId,
            UUID actorUserId,
            int page,
            int size,
            LocalDate fromDate,
            LocalDate toDate,
            AttendanceSessionStatus status) {
        authorization.requireManager(organizationId, classroomId, actorUserId);
        DateRange dates = dateRange(fromDate, toDate);
        PageRequest pageRequest = PageRequest.of(
                page,
                size,
                Sort.by("sessionDate").descending().and(Sort.by("id").descending()));
        Page<AttendanceSession> sessions = status == null
                ? sessionRepository.findAllByOrganization_IdAndClassroom_IdAndSessionDateBetween(
                        organizationId, classroomId, dates.from(), dates.to(), pageRequest)
                : sessionRepository.findAllByOrganization_IdAndClassroom_IdAndSessionDateBetweenAndStatus(
                        organizationId, classroomId, dates.from(), dates.to(), status, pageRequest);
        return PageResponse.from(sessions, AttendanceSessionListItem::from);
    }

    @Transactional(readOnly = true)
    public AttendanceSessionResponse get(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID actorUserId) {
        authorization.requireManager(organizationId, classroomId, actorUserId);
        AttendanceSession session = authorization.requireSession(
                organizationId, classroomId, sessionId);
        return responseWithCounts(session);
    }

    @Transactional
    public AttendanceSessionResponse finalizeSession(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID actorUserId) {
        authorization.requireManager(organizationId, classroomId, actorUserId);
        AttendanceSession session = authorization.requireSessionForUpdate(
                organizationId, classroomId, sessionId);
        session.finalizeSession();
        return responseWithCounts(session);
    }

    @Transactional
    public AttendanceSessionResponse reopen(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID actorUserId) {
        authorization.requireReopenAdministrator(organizationId, classroomId, actorUserId);
        AttendanceSession session = authorization.requireSessionForUpdate(
                organizationId, classroomId, sessionId);
        session.reopen();
        return responseWithCounts(session);
    }

    private AttendanceSessionResponse responseWithCounts(AttendanceSession session) {
        AttendanceMetricsService.AttendanceCounts counts = metricsService.sessionCounts(
                session.getOrganization().getId(),
                session.getClassroom().getId(),
                session.getId());
        return AttendanceSessionResponse.from(
                session,
                counts.present(),
                counts.absent(),
                counts.late(),
                counts.excused(),
                counts.unmarked(),
                counts.total());
    }

    static DateRange dateRange(LocalDate fromDate, LocalDate toDate) {
        LocalDate from = fromDate == null ? MIN_DATE : fromDate;
        LocalDate to = toDate == null ? MAX_DATE : toDate;
        if (from.isAfter(to)) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_DATE_INVALID);
        }
        return new DateRange(from, to);
    }

    record DateRange(LocalDate from, LocalDate to) {
    }
}
