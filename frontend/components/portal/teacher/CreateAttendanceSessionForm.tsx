"use client";

import { CalendarPlus, LockKeyhole } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { createAttendanceSession } from "@/lib/api/attendance";
import { portalErrorMessage } from "@/lib/api/errors";
import type { AttendanceSessionDetail, ClassroomDetail } from "@/lib/api/types";
import { canCreateAttendance } from "@/lib/portal/teacher";

function localToday() {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function CreateAttendanceSessionForm({
  organizationId,
  classroom,
  onCreated,
}: {
  organizationId: string;
  classroom: ClassroomDetail;
  onCreated: (session: AttendanceSessionDetail) => void;
}) {
  const [sessionDate, setSessionDate] = useState(localToday);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [mutation, setMutation] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const active = canCreateAttendance(classroom.status);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || inFlight.current) return;
    inFlight.current = true;
    setMutation("SUBMITTING");
    setMessage("");
    try {
      const created = await createAttendanceSession(organizationId, classroom.id, {
        sessionDate,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
      });
      setMutation("SUCCESS");
      setMessage("Đã tạo buổi điểm danh và chụp danh sách học viên hiện tại.");
      onCreated(created);
    } catch (error) {
      setMutation("ERROR");
      setMessage(portalErrorMessage(error));
    } finally {
      inFlight.current = false;
    }
  }

  if (!active) return <section className="attendance-create-disabled"><LockKeyhole size={20} /><div><strong>Không thể tạo buổi mới</strong><p>Lớp đã lưu trữ. Bạn vẫn có thể xem lịch sử điểm danh.</p></div></section>;

  return <form className="attendance-create-form" onSubmit={submit}>
    <div className="teacher-panel-head"><div><p className="portal-eyebrow">NEW SESSION</p><h2>Tạo buổi điểm danh</h2></div><CalendarPlus size={20} /></div>
    <div className="attendance-create-fields">
      <label><span>Ngày học</span><input type="date" required value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} disabled={mutation === "SUBMITTING"} /></label>
      <label><span>Tiêu đề <small>không bắt buộc</small></span><input type="text" maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Buổi học sáng" disabled={mutation === "SUBMITTING"} /></label>
      <label className="attendance-note-field"><span>Ghi chú <small>không bắt buộc</small></span><input type="text" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ghi chú chung cho buổi học" disabled={mutation === "SUBMITTING"} /></label>
      <button className="portal-button portal-button-primary" type="submit" disabled={!sessionDate || mutation === "SUBMITTING"}>{mutation === "SUBMITTING" ? <><span className="portal-spinner" />Đang tạo…</> : <><CalendarPlus size={17} />Tạo buổi</>}</button>
    </div>
    {message && <p className={`attendance-mutation-message is-${mutation.toLowerCase()}`} role={mutation === "ERROR" ? "alert" : "status"}>{message}</p>}
  </form>;
}
