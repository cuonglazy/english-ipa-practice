import type { AttendanceUiStatus } from "@/lib/portal/attendance";
import { ATTENDANCE_STATUS_META } from "@/lib/portal/attendance";

export type AttendanceSummaryValues = Record<AttendanceUiStatus, number>;

export function AttendanceSummary({ values, compact = false }: { values: AttendanceSummaryValues; compact?: boolean }) {
  return <dl className={`attendance-summary ${compact ? "is-compact" : ""}`} aria-label="Tóm tắt điểm danh">
    {(Object.keys(ATTENDANCE_STATUS_META) as AttendanceUiStatus[]).map((status) => {
      const meta = ATTENDANCE_STATUS_META[status];
      return <div className={`is-${meta.tone}`} key={status}><dt><span aria-hidden="true">{meta.symbol}</span>{meta.shortLabel}</dt><dd>{values[status]}</dd></div>;
    })}
  </dl>;
}
