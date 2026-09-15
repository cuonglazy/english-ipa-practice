import type { AttendanceRosterItem, AttendanceRecordStatus } from "@/lib/api/types";
import { ATTENDANCE_MARK_OPTIONS, ATTENDANCE_STATUS_META, type AttendanceDraft } from "@/lib/portal/attendance";

export function AttendanceRoster({
  roster,
  draft,
  disabled,
  onStatus,
}: {
  roster: AttendanceRosterItem[];
  draft: AttendanceDraft;
  disabled: boolean;
  onStatus: (studentId: string, status: AttendanceRecordStatus) => void;
}) {
  if (roster.length === 0) return <div className="teacher-inline-empty"><span aria-hidden="true">—</span><div><strong>Snapshot không có học viên</strong><p>Buổi này được tạo khi lớp chưa có học viên.</p></div></div>;
  return <div className="attendance-roster" role="table" aria-label="Điểm danh học viên">
    <div className="attendance-roster-head" role="row"><span role="columnheader">Học viên</span><span role="columnheader">Trạng thái</span></div>
    {roster.map((student) => {
      const selected = draft[student.studentId] ?? "UNMARKED";
      const selectedMeta = ATTENDANCE_STATUS_META[selected];
      return <div className="attendance-roster-row" role="row" key={student.studentId}>
        <div className="attendance-student" role="cell"><strong>{student.displayName}</strong><small>{student.email}</small><span className={`attendance-current is-${selectedMeta.tone}`}><i aria-hidden="true">{selectedMeta.symbol}</i>{selectedMeta.label}</span></div>
        <div className="attendance-segments" role="group" aria-label={`Trạng thái của ${student.displayName}`}>
          {ATTENDANCE_MARK_OPTIONS.map((status) => {
            const meta = ATTENDANCE_STATUS_META[status];
            return <button className={`is-${meta.tone}`} type="button" aria-pressed={selected === status} disabled={disabled} onClick={() => onStatus(student.studentId, status)} key={status}><span aria-hidden="true">{meta.symbol}</span>{meta.shortLabel}</button>;
          })}
        </div>
      </div>;
    })}
  </div>;
}
