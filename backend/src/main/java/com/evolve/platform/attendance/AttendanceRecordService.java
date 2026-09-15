package com.evolve.platform.attendance;

import com.evolve.platform.attendance.dto.AttendanceRecordResponse;
import com.evolve.platform.attendance.dto.BulkAttendanceEntry;
import com.evolve.platform.attendance.dto.BulkAttendanceRequest;
import com.evolve.platform.attendance.dto.BulkAttendanceResponse;
import com.evolve.platform.attendance.dto.MarkAttendanceRequest;
import com.evolve.platform.classroom.ClassroomAuthorizationService.ClassroomAccess;
import com.evolve.platform.common.api.ApiErrorCode;
import com.evolve.platform.common.api.ApiException;
import com.evolve.platform.user.User;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static com.evolve.platform.common.api.ApiLimits.MAX_BULK_SIZE;

@Service
public class AttendanceRecordService {

    private final AttendanceAuthorizationService authorization;
    private final AttendanceSessionStudentRepository snapshotRepository;
    private final AttendanceRecordRepository recordRepository;
    private final Clock clock;

    public AttendanceRecordService(
            AttendanceAuthorizationService authorization,
            AttendanceSessionStudentRepository snapshotRepository,
            AttendanceRecordRepository recordRepository,
            Clock clock) {
        this.authorization = authorization;
        this.snapshotRepository = snapshotRepository;
        this.recordRepository = recordRepository;
        this.clock = clock;
    }

    @Transactional
    public AttendanceRecordResponse mark(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID studentUserId,
            UUID actorUserId,
            MarkAttendanceRequest request) {
        ClassroomAccess access = authorization.requireManager(
                organizationId, classroomId, actorUserId);
        AttendanceSession session = authorization.requireSessionForUpdate(
                organizationId, classroomId, sessionId);
        requireOpen(session);
        AttendanceStatus status = parseStatus(request.status());
        AttendanceSessionStudent snapshotStudent = snapshotRepository
                .findByOrganization_IdAndClassroom_IdAndSession_IdAndStudentUser_Id(
                        organizationId, classroomId, sessionId, studentUserId)
                .orElseThrow(() -> new ApiException(
                        ApiErrorCode.STUDENT_NOT_IN_ATTENDANCE_SESSION));
        User marker = access.membership().getUser();
        Instant markedAt = clock.instant();
        AttendanceRecord record = recordRepository
                .findByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_Id(
                        organizationId, classroomId, sessionId, studentUserId)
                .map(existing -> {
                    existing.update(status, markedAt, marker, request.note());
                    return existing;
                })
                .orElseGet(() -> new AttendanceRecord(
                        snapshotStudent, status, markedAt, marker, request.note()));
        try {
            return AttendanceRecordResponse.from(recordRepository.saveAndFlush(record));
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_RECORD_INVALID);
        }
    }

    @Transactional
    public BulkAttendanceResponse markBulk(
            UUID organizationId,
            UUID classroomId,
            UUID sessionId,
            UUID actorUserId,
            BulkAttendanceRequest request) {
        ClassroomAccess access = authorization.requireManager(
                organizationId, classroomId, actorUserId);
        AttendanceSession session = authorization.requireSessionForUpdate(
                organizationId, classroomId, sessionId);
        requireOpen(session);
        List<ParsedAttendanceEntry> entries = validateEntries(request.records());
        List<UUID> studentIds = entries.stream().map(ParsedAttendanceEntry::studentId).toList();
        Map<UUID, AttendanceSessionStudent> snapshotByStudent = new HashMap<>();
        snapshotRepository.findAllByOrganization_IdAndClassroom_IdAndSession_IdAndStudentUser_IdIn(
                        organizationId, classroomId, sessionId, studentIds)
                .forEach(snapshot -> snapshotByStudent.put(
                        snapshot.getStudentUser().getId(), snapshot));
        if (snapshotByStudent.size() != studentIds.size()) {
            throw new ApiException(ApiErrorCode.STUDENT_NOT_IN_ATTENDANCE_SESSION);
        }

        Map<UUID, AttendanceRecord> recordsByStudent = new LinkedHashMap<>();
        recordRepository
                .findAllByOrganization_IdAndClassroom_IdAndSession_IdAndSnapshotStudent_StudentUser_IdIn(
                        organizationId, classroomId, sessionId, studentIds)
                .forEach(record -> recordsByStudent.put(
                        record.getSnapshotStudent().getStudentUser().getId(), record));
        User marker = access.membership().getUser();
        Instant markedAt = clock.instant();
        List<AttendanceRecord> records = new ArrayList<>(entries.size());
        for (ParsedAttendanceEntry entry : entries) {
            AttendanceRecord record = recordsByStudent.get(entry.studentId());
            if (record == null) {
                record = new AttendanceRecord(
                        snapshotByStudent.get(entry.studentId()),
                        entry.status(),
                        markedAt,
                        marker,
                        entry.note());
            } else {
                record.update(entry.status(), markedAt, marker, entry.note());
            }
            records.add(record);
        }
        try {
            recordRepository.saveAllAndFlush(records);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_RECORD_INVALID);
        }
        return new BulkAttendanceResponse(records.stream()
                .map(AttendanceRecordResponse::from)
                .toList());
    }

    private List<ParsedAttendanceEntry> validateEntries(List<BulkAttendanceEntry> requested) {
        if (requested.size() > MAX_BULK_SIZE) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_BULK_LIMIT_EXCEEDED);
        }
        Set<UUID> seen = new HashSet<>();
        List<ParsedAttendanceEntry> parsed = new ArrayList<>(requested.size());
        for (BulkAttendanceEntry entry : requested) {
            if (!seen.add(entry.studentId())) {
                throw new ApiException(ApiErrorCode.DUPLICATE_ATTENDANCE_ENTRY);
            }
            parsed.add(new ParsedAttendanceEntry(
                    entry.studentId(), parseStatus(entry.status()), entry.note()));
        }
        return parsed;
    }

    private AttendanceStatus parseStatus(String value) {
        try {
            return AttendanceStatus.fromApiValue(value);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVALID_ATTENDANCE_STATUS);
        }
    }

    private void requireOpen(AttendanceSession session) {
        if (session.isFinalized()) {
            throw new ApiException(ApiErrorCode.ATTENDANCE_SESSION_FINALIZED);
        }
    }

    private record ParsedAttendanceEntry(UUID studentId, AttendanceStatus status, String note) {
    }
}
