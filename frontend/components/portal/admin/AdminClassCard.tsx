"use client";

import Link from "next/link";
import { Archive, ArrowRight, CalendarCheck, UsersRound } from "lucide-react";
import { useRef, useState } from "react";
import { archiveClassroom } from "@/lib/api/classrooms";
import { portalErrorMessage } from "@/lib/api/errors";
import type { ClassroomDetail } from "@/lib/api/types";
import { formatClassDateRange } from "@/lib/portal/teacher";

export function AdminClassCard({ organizationId, classroom }: { organizationId: string; classroom: ClassroomDetail }) {
  const [current, setCurrent] = useState(classroom);
  const [confirm, setConfirm] = useState(false);
  const [state, setState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const lock = useRef(false);

  async function archive() {
    if (current.status === "ARCHIVED" || lock.current) return;
    lock.current = true; setState("SUBMITTING"); setMessage("");
    try {
      const archived = await archiveClassroom(organizationId, current.id);
      setCurrent(archived); setState("SUCCESS"); setMessage("Đã lưu trữ lớp."); setConfirm(false);
    } catch (error) { setState("ERROR"); setMessage(portalErrorMessage(error)); }
    finally { lock.current = false; }
  }

  return <article className="admin-class-card">
    <div className="admin-class-card-head"><span className={`teacher-status-badge is-${current.status.toLowerCase()}`}>{current.status === "ACTIVE" ? "Đang hoạt động" : "Đã lưu trữ"}</span><code>{current.code}</code></div>
    <div><h3>{current.name}</h3><p>{current.description || "Chưa có mô tả lớp học."}</p></div>
    <dl><div><dt><UsersRound size={15} />Học viên</dt><dd>{current.studentCount}</dd></div><div><dt>Giáo viên</dt><dd>{current.teacherCount}</dd></div><div><dt><CalendarCheck size={15} />Thời gian</dt><dd>{formatClassDateRange(current.startDate, current.endDate)}</dd></div></dl>
    {message && <p className={`admin-card-message is-${state.toLowerCase()}`} role={state === "ERROR" ? "alert" : "status"}>{message}</p>}
    <div className="admin-card-actions"><Link className="portal-button portal-button-primary" href={`/portal/admin/class?classId=${encodeURIComponent(current.id)}`}>Mở lớp<ArrowRight size={16} /></Link>{current.status === "ACTIVE" && !confirm && <button className="portal-button portal-button-quiet" type="button" onClick={() => setConfirm(true)}><Archive size={16} />Lưu trữ</button>}{confirm && <span className="admin-inline-confirm"><button type="button" onClick={() => setConfirm(false)} disabled={state === "SUBMITTING"}>Hủy</button><button type="button" onClick={() => void archive()} disabled={state === "SUBMITTING"}>{state === "SUBMITTING" ? "Đang lưu…" : "Xác nhận"}</button></span>}</div>
  </article>;
}
