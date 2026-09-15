import type {
  AttendanceRecordStatus,
  AttendanceRosterItem,
  AttendanceSessionDetail,
  BulkAttendanceEntry,
  PageResponse,
} from "../api/types";

export type AttendanceUiStatus = AttendanceRecordStatus | "UNMARKED";
export type AttendanceDraft = Record<string, AttendanceUiStatus>;

export const ATTENDANCE_STATUS_META = {
  UNMARKED: { label: "Chưa đánh dấu", shortLabel: "Chưa chọn", symbol: "—", tone: "unmarked" },
  PRESENT: { label: "Có mặt", shortLabel: "Có mặt", symbol: "✓", tone: "present" },
  ABSENT: { label: "Vắng", shortLabel: "Vắng", symbol: "×", tone: "absent" },
  LATE: { label: "Đi muộn", shortLabel: "Muộn", symbol: "◷", tone: "late" },
  EXCUSED: { label: "Có phép", shortLabel: "Có phép", symbol: "○", tone: "excused" },
} as const satisfies Record<AttendanceUiStatus, {
  label: string;
  shortLabel: string;
  symbol: string;
  tone: string;
}>;

export const ATTENDANCE_MARK_OPTIONS = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;

export function attendanceUiStatus(status: AttendanceRecordStatus | null): AttendanceUiStatus {
  return status ?? "UNMARKED";
}

export function createAttendanceDraft(roster: AttendanceRosterItem[]): AttendanceDraft {
  return Object.fromEntries(roster.map((student) => [student.studentId, attendanceUiStatus(student.status)]));
}

export function markAllPresent(roster: AttendanceRosterItem[]): AttendanceDraft {
  return Object.fromEntries(roster.map((student) => [student.studentId, "PRESENT"]));
}

export function attendanceSummary(roster: AttendanceRosterItem[], draft: AttendanceDraft) {
  const summary: Record<AttendanceUiStatus, number> = {
    UNMARKED: 0,
    PRESENT: 0,
    ABSENT: 0,
    LATE: 0,
    EXCUSED: 0,
  };
  roster.forEach((student) => {
    const status = draft[student.studentId] ?? attendanceUiStatus(student.status);
    summary[status] += 1;
  });
  return summary;
}

export function buildBulkAttendancePayload(
  roster: AttendanceRosterItem[],
  draft: AttendanceDraft,
): BulkAttendanceEntry[] {
  const seen = new Set<string>();
  const records: BulkAttendanceEntry[] = [];
  for (const student of roster) {
    if (seen.has(student.studentId)) throw new Error("DUPLICATE_ATTENDANCE_ENTRY");
    seen.add(student.studentId);
    const next = draft[student.studentId] ?? attendanceUiStatus(student.status);
    const saved = attendanceUiStatus(student.status);
    if (next !== "UNMARKED" && next !== saved) {
      records.push({ studentId: student.studentId, status: next, note: student.note });
    }
  }
  return records;
}

export function isAttendanceEditable(status: "OPEN" | "FINALIZED") {
  return status === "OPEN";
}

export function mergeAttendanceSessionPage(
  sessions: PageResponse<AttendanceSessionDetail>,
  overlays: AttendanceSessionDetail[],
) {
  const replacements = new Map(overlays.map((session) => [session.id, session]));
  return {
    ...sessions,
    content: sessions.content.map((session) => replacements.get(session.id) ?? session),
  };
}
