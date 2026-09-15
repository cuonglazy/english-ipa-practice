"use client";

import { CheckCheck, LockKeyhole, Save, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { finalizeAttendanceSession, getAttendanceRoster, getAttendanceSession, saveAttendanceRecords } from "@/lib/api/attendance";
import { portalErrorMessage } from "@/lib/api/errors";
import type { AttendanceRecordStatus, AttendanceRosterItem, AttendanceSessionDetail } from "@/lib/api/types";
import {
  attendanceSummary,
  buildBulkAttendancePayload,
  createAttendanceDraft,
  isAttendanceEditable,
  markAllPresent,
  type AttendanceDraft,
} from "@/lib/portal/attendance";
import { formatPortalDate } from "@/lib/portal/teacher";
import { TeacherDataState } from "./TeacherDataState";
import { AttendanceRoster } from "./AttendanceRoster";
import { AttendanceSummary } from "./AttendanceSummary";
import { useOrganizationResource } from "./useOrganizationResource";

type WorkspaceData = { session: AttendanceSessionDetail; roster: AttendanceRosterItem[] };

export function AttendanceWorkspace({
  organizationId,
  organizationRevision,
  classId,
  sessionId,
  onSessionUpdated,
}: {
  organizationId: string;
  organizationRevision: number;
  classId: string;
  sessionId: string;
  onSessionUpdated: (session: AttendanceSessionDetail) => void;
}) {
  const load = useCallback(async (activeOrganizationId: string, signal: AbortSignal): Promise<WorkspaceData> => {
    const [attendanceSession, roster] = await Promise.all([
      getAttendanceSession(activeOrganizationId, classId, sessionId, signal),
      getAttendanceRoster(activeOrganizationId, classId, sessionId, signal),
    ]);
    return { session: attendanceSession, roster };
  }, [classId, sessionId]);
  const resource = useOrganizationResource(organizationId, organizationRevision, load);

  if (resource.status === "LOADING") return <TeacherDataState kind="LOADING" body="Đang tải snapshot học viên của buổi điểm danh." />;
  if (resource.status === "ERROR") return <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />;
  return <AttendanceEditor key={`${organizationRevision}:${sessionId}`} organizationId={organizationId} classId={classId} initial={resource.data} onSessionUpdated={onSessionUpdated} />;
}

function AttendanceEditor({
  organizationId,
  classId,
  initial,
  onSessionUpdated,
}: {
  organizationId: string;
  classId: string;
  initial: WorkspaceData;
  onSessionUpdated: (session: AttendanceSessionDetail) => void;
}) {
  const [currentSession, setCurrentSession] = useState(initial.session);
  const [savedRoster, setSavedRoster] = useState(initial.roster);
  const [draft, setDraft] = useState<AttendanceDraft>(() => createAttendanceDraft(initial.roster));
  const [saveState, setSaveState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [saveMessage, setSaveMessage] = useState("");
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const saveLock = useRef(false);
  const finalizeLock = useRef(false);
  const editable = isAttendanceEditable(currentSession.status);
  const summary = useMemo(() => attendanceSummary(savedRoster, draft), [draft, savedRoster]);
  const payloadResult = useMemo(() => {
    try { return { records: buildBulkAttendancePayload(savedRoster, draft), error: false } as const; }
    catch { return { records: [], error: true } as const; }
  }, [draft, savedRoster]);
  const hasUnsavedChanges = payloadResult.records.length > 0;

  function setStatus(studentId: string, status: AttendanceRecordStatus) {
    if (!editable) return;
    setDraft((current) => ({ ...current, [studentId]: status }));
    setSaveState("IDLE");
    setSaveMessage("");
    setConfirmFinalize(false);
  }

  function setAllPresent() {
    if (!editable) return;
    setDraft(markAllPresent(savedRoster));
    setSaveState("IDLE");
    setSaveMessage("");
    setConfirmFinalize(false);
  }

  async function save() {
    if (!editable || saveLock.current || payloadResult.error || !hasUnsavedChanges) return;
    if (payloadResult.records.length > 100) {
      setSaveState("ERROR");
      setSaveMessage("Có hơn 100 thay đổi. Backend hiện chỉ cho phép tối đa 100 bản ghi trong một lần lưu.");
      return;
    }
    saveLock.current = true;
    setSaveState("SUBMITTING");
    setSaveMessage("");
    try {
      const response = await saveAttendanceRecords(organizationId, classId, currentSession.id, payloadResult.records);
      const savedByStudent = new Map(response.records.map((record) => [record.studentId, record.status]));
      const updatedRoster = savedRoster.map((student) => savedByStudent.has(student.studentId)
        ? { ...student, status: savedByStudent.get(student.studentId) ?? student.status }
        : student);
      const updatedDraft = createAttendanceDraft(updatedRoster);
      const updatedSummary = attendanceSummary(updatedRoster, updatedDraft);
      const updatedSession = {
        ...currentSession,
        present: updatedSummary.PRESENT,
        absent: updatedSummary.ABSENT,
        late: updatedSummary.LATE,
        excused: updatedSummary.EXCUSED,
        unmarked: updatedSummary.UNMARKED,
        totalStudents: updatedRoster.length,
      };
      setSavedRoster(updatedRoster);
      setDraft(updatedDraft);
      setCurrentSession(updatedSession);
      onSessionUpdated(updatedSession);
      setSaveState("SUCCESS");
      setSaveMessage(`Đã lưu ${response.records.length} thay đổi vào EVOLVE Center.`);
    } catch (error) {
      setSaveState("ERROR");
      setSaveMessage(portalErrorMessage(error));
    } finally {
      saveLock.current = false;
    }
  }

  async function finalizeSession() {
    if (!editable || hasUnsavedChanges || finalizeLock.current) return;
    finalizeLock.current = true;
    setFinalizing(true);
    setSaveMessage("");
    try {
      const finalized = await finalizeAttendanceSession(organizationId, classId, currentSession.id);
      setCurrentSession(finalized);
      onSessionUpdated(finalized);
      setConfirmFinalize(false);
      setSaveState("SUCCESS");
      setSaveMessage("Buổi điểm danh đã được chốt và chuyển sang chỉ đọc.");
    } catch (error) {
      setSaveState("ERROR");
      setSaveMessage(portalErrorMessage(error));
    } finally {
      finalizeLock.current = false;
      setFinalizing(false);
    }
  }

  return <section className="attendance-workspace">
    <header className="attendance-workspace-head">
      <div><p className="portal-eyebrow">ATTENDANCE ROSTER</p><h2>{currentSession.title || "Buổi học"}</h2><p>{formatPortalDate(currentSession.sessionDate)} · Snapshot {savedRoster.length} học viên</p></div>
      <span className={`teacher-status-badge is-${currentSession.status.toLowerCase()}`}>{currentSession.status === "OPEN" ? "Đang mở" : "Đã chốt"}</span>
    </header>
    <AttendanceSummary values={summary} />
    {editable && <div className="attendance-toolbar">
      <button className="portal-button portal-button-quiet" type="button" onClick={setAllPresent} disabled={saveState === "SUBMITTING" || finalizing || savedRoster.length === 0}><CheckCheck size={17} />Đánh dấu tất cả có mặt</button>
      <span>{hasUnsavedChanges ? `${payloadResult.records.length} thay đổi chưa lưu` : "Mọi thay đổi đã được lưu"}</span>
      <button className="portal-button portal-button-primary" type="button" onClick={() => void save()} disabled={!hasUnsavedChanges || payloadResult.error || saveState === "SUBMITTING" || finalizing}><Save size={17} />{saveState === "SUBMITTING" ? "Đang lưu…" : "Lưu thay đổi"}</button>
    </div>}
    {!editable && <div className="attendance-readonly"><LockKeyhole size={18} /><span><strong>Buổi điểm danh đã chốt</strong><small>Danh sách dưới đây chỉ có thể xem và không thể chỉnh sửa.</small></span></div>}
    {payloadResult.error && <p className="attendance-mutation-message is-error" role="alert">Snapshot có học viên bị trùng. Vui lòng tải lại buổi điểm danh.</p>}
    {saveMessage && <p className={`attendance-mutation-message is-${saveState.toLowerCase()}`} role={saveState === "ERROR" ? "alert" : "status"}>{saveMessage}</p>}
    <AttendanceRoster roster={savedRoster} draft={draft} disabled={!editable || saveState === "SUBMITTING" || finalizing} onStatus={setStatus} />
    {editable && <footer className="attendance-finalize">
      {!confirmFinalize
        ? <button className="portal-button portal-button-quiet" type="button" disabled={hasUnsavedChanges || saveState === "SUBMITTING"} onClick={() => setConfirmFinalize(true)}><ShieldCheck size={17} />Chốt buổi điểm danh</button>
        : <div className="attendance-finalize-confirm" role="group" aria-label="Xác nhận chốt điểm danh"><div>{summary.UNMARKED > 0 ? <TriangleAlert size={20} /> : <ShieldCheck size={20} />}<span><strong>Xác nhận chốt buổi?</strong><small>{summary.UNMARKED > 0 ? `Còn ${summary.UNMARKED} học viên chưa được đánh dấu. EVOLVE sẽ không tự đổi thành vắng.` : "Tất cả học viên đã có trạng thái. Sau khi chốt, giáo viên chỉ có thể xem."}</small></span></div><div><button className="portal-button portal-button-quiet" type="button" onClick={() => setConfirmFinalize(false)} disabled={finalizing}>Hủy</button><button className="portal-button portal-button-primary" type="button" onClick={() => void finalizeSession()} disabled={finalizing}>{finalizing ? "Đang chốt…" : "Xác nhận chốt"}</button></div></div>}
      {hasUnsavedChanges && <p>Hãy lưu thay đổi trước khi chốt buổi.</p>}
    </footer>}
  </section>;
}
