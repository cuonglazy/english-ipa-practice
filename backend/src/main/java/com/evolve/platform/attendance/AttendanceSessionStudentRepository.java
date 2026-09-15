package com.evolve.platform.attendance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceSessionStudentRepository
        extends JpaRepository<AttendanceSessionStudent, UUID> {

    @EntityGraph(attributePaths = {"studentUser", "studentMembership"})
    Optional<AttendanceSessionStudent>
            findByOrganization_IdAndClassroom_IdAndSession_IdAndStudentUser_Id(
                    UUID organizationId,
                    UUID classroomId,
                    UUID sessionId,
                    UUID studentUserId);

    @EntityGraph(attributePaths = {"studentUser", "studentMembership"})
    List<AttendanceSessionStudent>
            findAllByOrganization_IdAndClassroom_IdAndSession_IdAndStudentUser_IdIn(
                    UUID organizationId,
                    UUID classroomId,
                    UUID sessionId,
                    List<UUID> studentUserIds);

    boolean existsByOrganization_IdAndStudentMembership_Id(
            UUID organizationId,
            UUID membershipId);

    @Query("""
            select count(snapshot)
            from AttendanceSessionStudent snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.studentUser.id = :studentUserId
              and exists (
                  select classMember.id
                  from ClassMember classMember
                  where classMember.organization.id = :organizationId
                    and classMember.classroom.id = snapshot.classroom.id
                    and classMember.membership.user.id = :teacherUserId
                    and classMember.classRole = com.evolve.platform.classroom.ClassRole.TEACHER
              )
            """)
    long countHistoryVisibleToTeacher(
            @Param("organizationId") UUID organizationId,
            @Param("studentUserId") UUID studentUserId,
            @Param("teacherUserId") UUID teacherUserId);

    @Query(value = """
            select snapshot.studentUser.id as studentId,
                   snapshot.studentUser.displayName as displayName,
                   snapshot.studentUser.email as email,
                   record.status as status,
                   record.note as note,
                   record.markedAt as markedAt,
                   marker.id as markedByUserId,
                   marker.displayName as markedByDisplayName
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            left join record.markedBy marker
            where snapshot.organization.id = :organizationId
              and snapshot.classroom.id = :classroomId
              and snapshot.session.id = :sessionId
            order by snapshot.studentUser.displayName, snapshot.studentUser.id
            """,
            countQuery = """
                    select count(snapshot)
                    from AttendanceSessionStudent snapshot
                    where snapshot.organization.id = :organizationId
                      and snapshot.classroom.id = :classroomId
                      and snapshot.session.id = :sessionId
                    """)
    Page<AttendanceRosterView> findRoster(
            @Param("organizationId") UUID organizationId,
            @Param("classroomId") UUID classroomId,
            @Param("sessionId") UUID sessionId,
            Pageable pageable);

    @Query(value = """
            select snapshot.organization.id as organizationId,
                   snapshot.organization.name as organizationName,
                   snapshot.classroom.id as classId,
                   snapshot.classroom.name as className,
                   snapshot.session.id as sessionId,
                   snapshot.session.sessionDate as sessionDate,
                   record.status as status,
                   record.note as note
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.studentUser.id = :studentUserId
              and snapshot.session.sessionDate between :fromDate and :toDate
            order by snapshot.session.sessionDate desc, snapshot.session.id desc
            """,
            countQuery = """
                    select count(snapshot)
                    from AttendanceSessionStudent snapshot
                    where snapshot.organization.id = :organizationId
                      and snapshot.studentUser.id = :studentUserId
                      and snapshot.session.sessionDate between :fromDate and :toDate
                    """)
    Page<AttendanceHistoryView> findStudentHistory(
            @Param("organizationId") UUID organizationId,
            @Param("studentUserId") UUID studentUserId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    @Query(value = """
            select snapshot.organization.id as organizationId,
                   snapshot.organization.name as organizationName,
                   snapshot.classroom.id as classId,
                   snapshot.classroom.name as className,
                   snapshot.session.id as sessionId,
                   snapshot.session.sessionDate as sessionDate,
                   record.status as status,
                   record.note as note
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.studentUser.id = :studentUserId
              and snapshot.session.sessionDate between :fromDate and :toDate
              and exists (
                  select classMember.id
                  from ClassMember classMember
                  where classMember.organization.id = :organizationId
                    and classMember.classroom.id = snapshot.classroom.id
                    and classMember.membership.user.id = :teacherUserId
                    and classMember.classRole = com.evolve.platform.classroom.ClassRole.TEACHER
              )
            order by snapshot.session.sessionDate desc, snapshot.session.id desc
            """,
            countQuery = """
                    select count(snapshot)
                    from AttendanceSessionStudent snapshot
                    where snapshot.organization.id = :organizationId
                      and snapshot.studentUser.id = :studentUserId
                      and snapshot.session.sessionDate between :fromDate and :toDate
                      and exists (
                          select classMember.id
                          from ClassMember classMember
                          where classMember.organization.id = :organizationId
                            and classMember.classroom.id = snapshot.classroom.id
                            and classMember.membership.user.id = :teacherUserId
                            and classMember.classRole = com.evolve.platform.classroom.ClassRole.TEACHER
                      )
                    """)
    Page<AttendanceHistoryView> findStudentHistoryForTeacher(
            @Param("organizationId") UUID organizationId,
            @Param("studentUserId") UUID studentUserId,
            @Param("teacherUserId") UUID teacherUserId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    @Query(value = """
            select snapshot.organization.id as organizationId,
                   snapshot.organization.name as organizationName,
                   snapshot.classroom.id as classId,
                   snapshot.classroom.name as className,
                   snapshot.session.id as sessionId,
                   snapshot.session.sessionDate as sessionDate,
                   record.status as status,
                   record.note as note
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.studentUser.id = :studentUserId
              and snapshot.session.sessionDate between :fromDate and :toDate
            order by snapshot.session.sessionDate desc, snapshot.session.id desc
            """,
            countQuery = """
                    select count(snapshot)
                    from AttendanceSessionStudent snapshot
                    where snapshot.studentUser.id = :studentUserId
                      and snapshot.session.sessionDate between :fromDate and :toDate
                    """)
    Page<AttendanceHistoryView> findMyHistory(
            @Param("studentUserId") UUID studentUserId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    @Query("""
            select count(snapshot) as totalCount,
                   coalesce(sum(case when record.status = :present then 1 else 0 end), 0) as presentCount,
                   coalesce(sum(case when record.status = :absent then 1 else 0 end), 0) as absentCount,
                   coalesce(sum(case when record.status = :late then 1 else 0 end), 0) as lateCount,
                   coalesce(sum(case when record.status = :excused then 1 else 0 end), 0) as excusedCount
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.classroom.id = :classroomId
              and snapshot.session.id = :sessionId
            """)
    AttendanceCountsView summarizeSession(
            @Param("organizationId") UUID organizationId,
            @Param("classroomId") UUID classroomId,
            @Param("sessionId") UUID sessionId,
            @Param("present") AttendanceStatus present,
            @Param("absent") AttendanceStatus absent,
            @Param("late") AttendanceStatus late,
            @Param("excused") AttendanceStatus excused);

    @Query("""
            select count(snapshot) as totalCount,
                   coalesce(sum(case when record.status = :present then 1 else 0 end), 0) as presentCount,
                   coalesce(sum(case when record.status = :absent then 1 else 0 end), 0) as absentCount,
                   coalesce(sum(case when record.status = :late then 1 else 0 end), 0) as lateCount,
                   coalesce(sum(case when record.status = :excused then 1 else 0 end), 0) as excusedCount
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.classroom.id = :classroomId
            """)
    AttendanceCountsView summarizeClass(
            @Param("organizationId") UUID organizationId,
            @Param("classroomId") UUID classroomId,
            @Param("present") AttendanceStatus present,
            @Param("absent") AttendanceStatus absent,
            @Param("late") AttendanceStatus late,
            @Param("excused") AttendanceStatus excused);

    @Query("""
            select count(snapshot) as totalCount,
                   coalesce(sum(case when record.status = :present then 1 else 0 end), 0) as presentCount,
                   coalesce(sum(case when record.status = :absent then 1 else 0 end), 0) as absentCount,
                   coalesce(sum(case when record.status = :late then 1 else 0 end), 0) as lateCount,
                   coalesce(sum(case when record.status = :excused then 1 else 0 end), 0) as excusedCount
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.studentUser.id = :studentUserId
            """)
    AttendanceCountsView summarizeStudent(
            @Param("organizationId") UUID organizationId,
            @Param("studentUserId") UUID studentUserId,
            @Param("present") AttendanceStatus present,
            @Param("absent") AttendanceStatus absent,
            @Param("late") AttendanceStatus late,
            @Param("excused") AttendanceStatus excused);

    @Query("""
            select count(snapshot) as totalCount,
                   coalesce(sum(case when record.status = :present then 1 else 0 end), 0) as presentCount,
                   coalesce(sum(case when record.status = :absent then 1 else 0 end), 0) as absentCount,
                   coalesce(sum(case when record.status = :late then 1 else 0 end), 0) as lateCount,
                   coalesce(sum(case when record.status = :excused then 1 else 0 end), 0) as excusedCount
            from AttendanceSessionStudent snapshot
            left join AttendanceRecord record on record.snapshotStudent = snapshot
            where snapshot.organization.id = :organizationId
              and snapshot.studentUser.id = :studentUserId
              and exists (
                  select classMember.id
                  from ClassMember classMember
                  where classMember.organization.id = :organizationId
                    and classMember.classroom.id = snapshot.classroom.id
                    and classMember.membership.user.id = :teacherUserId
                    and classMember.classRole = com.evolve.platform.classroom.ClassRole.TEACHER
              )
            """)
    AttendanceCountsView summarizeStudentForTeacher(
            @Param("organizationId") UUID organizationId,
            @Param("studentUserId") UUID studentUserId,
            @Param("teacherUserId") UUID teacherUserId,
            @Param("present") AttendanceStatus present,
            @Param("absent") AttendanceStatus absent,
            @Param("late") AttendanceStatus late,
            @Param("excused") AttendanceStatus excused);

    interface AttendanceRosterView {
        UUID getStudentId();

        String getDisplayName();

        String getEmail();

        AttendanceStatus getStatus();

        String getNote();

        Instant getMarkedAt();

        UUID getMarkedByUserId();

        String getMarkedByDisplayName();
    }

    interface AttendanceHistoryView {
        UUID getOrganizationId();

        String getOrganizationName();

        UUID getClassId();

        String getClassName();

        UUID getSessionId();

        LocalDate getSessionDate();

        AttendanceStatus getStatus();

        String getNote();
    }

    interface AttendanceCountsView {
        Long getTotalCount();

        Long getPresentCount();

        Long getAbsentCount();

        Long getLateCount();

        Long getExcusedCount();
    }
}
