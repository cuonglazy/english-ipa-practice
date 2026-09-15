package com.evolve.platform.attendance;

import com.evolve.platform.attendance.AttendanceSessionStudentRepository.AttendanceCountsView;
import com.evolve.platform.attendance.dto.ClassAttendanceSummaryResponse;
import com.evolve.platform.attendance.dto.StudentAttendanceSummaryResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class AttendanceMetricsService {

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceSessionStudentRepository snapshotRepository;
    private final AttendanceRateCalculator rateCalculator;

    public AttendanceMetricsService(
            AttendanceSessionRepository sessionRepository,
            AttendanceSessionStudentRepository snapshotRepository,
            AttendanceRateCalculator rateCalculator) {
        this.sessionRepository = sessionRepository;
        this.snapshotRepository = snapshotRepository;
        this.rateCalculator = rateCalculator;
    }

    public AttendanceCounts sessionCounts(UUID organizationId, UUID classroomId, UUID sessionId) {
        return counts(snapshotRepository.summarizeSession(
                organizationId,
                classroomId,
                sessionId,
                AttendanceStatus.PRESENT,
                AttendanceStatus.ABSENT,
                AttendanceStatus.LATE,
                AttendanceStatus.EXCUSED));
    }

    public ClassAttendanceSummaryResponse classSummary(UUID organizationId, UUID classroomId) {
        AttendanceCounts counts = counts(snapshotRepository.summarizeClass(
                organizationId,
                classroomId,
                AttendanceStatus.PRESENT,
                AttendanceStatus.ABSENT,
                AttendanceStatus.LATE,
                AttendanceStatus.EXCUSED));
        return new ClassAttendanceSummaryResponse(
                sessionRepository.countByOrganization_IdAndClassroom_Id(organizationId, classroomId),
                counts.total(),
                counts.present(),
                counts.absent(),
                counts.late(),
                counts.excused(),
                counts.unmarked(),
                rateCalculator.calculate(
                        counts.present(), counts.absent(), counts.late(), counts.excused()));
    }

    public StudentAttendanceSummaryResponse studentSummary(
            UUID organizationId,
            UUID studentUserId,
            UUID teacherUserId) {
        AttendanceCountsView view = teacherUserId == null
                ? snapshotRepository.summarizeStudent(
                        organizationId,
                        studentUserId,
                        AttendanceStatus.PRESENT,
                        AttendanceStatus.ABSENT,
                        AttendanceStatus.LATE,
                        AttendanceStatus.EXCUSED)
                : snapshotRepository.summarizeStudentForTeacher(
                        organizationId,
                        studentUserId,
                        teacherUserId,
                        AttendanceStatus.PRESENT,
                        AttendanceStatus.ABSENT,
                        AttendanceStatus.LATE,
                        AttendanceStatus.EXCUSED);
        AttendanceCounts counts = counts(view);
        return new StudentAttendanceSummaryResponse(
                counts.total(),
                counts.present(),
                counts.absent(),
                counts.late(),
                counts.excused(),
                counts.unmarked(),
                rateCalculator.calculate(
                        counts.present(), counts.absent(), counts.late(), counts.excused()));
    }

    private AttendanceCounts counts(AttendanceCountsView view) {
        return new AttendanceCounts(
                safe(view.getTotalCount()),
                safe(view.getPresentCount()),
                safe(view.getAbsentCount()),
                safe(view.getLateCount()),
                safe(view.getExcusedCount()));
    }

    private long safe(Long value) {
        return value == null ? 0 : value;
    }

    public record AttendanceCounts(
            long total,
            long present,
            long absent,
            long late,
            long excused) {

        public long unmarked() {
            return total - present - absent - late - excused;
        }
    }
}
