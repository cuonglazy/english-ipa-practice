"use client";

import { GraduationCap, Search, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { getOrganizationDirectory } from "@/lib/api/directories";
import { assignClassTeacher, enrollClassStudent, removeClassStudent, removeClassTeacher } from "@/lib/api/classrooms";
import { portalErrorMessage } from "@/lib/api/errors";
import type { ClassMember, ClassRole, ClassroomStatus } from "@/lib/api/types";
import { formatPortalDate } from "@/lib/portal/teacher";
import { useOrganizationResource } from "../teacher/useOrganizationResource";

export function ClassMemberManager({ organizationId, organizationRevision, classId, classroomStatus, role, members, onAdded, onRemoved }: { organizationId: string; organizationRevision: number; classId: string; classroomStatus: ClassroomStatus; role: ClassRole; members: ClassMember[]; onAdded: (member: ClassMember) => void; onRemoved: (userId: string) => void }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [mutation, setMutation] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const kind = role === "TEACHER" ? "teachers" : "students";
  const label = role === "TEACHER" ? "giáo viên" : "học viên";
  const Icon = role === "TEACHER" ? UsersRound : GraduationCap;
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getOrganizationDirectory(activeOrganizationId, kind, 0, 50, query, signal)
  ), [kind, query]);
  const directory = useOrganizationResource(organizationId, organizationRevision, load, classroomStatus === "ACTIVE");
  const assignedIds = new Set(members.map((member) => member.userId));
  const candidates = directory.status === "SUCCESS" ? directory.data.content.filter((member) => !assignedIds.has(member.userId)) : [];

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setQuery(input.trim()); setSelectedUserId("");
  }

  async function add() {
    if (!selectedUserId || lock.current || classroomStatus !== "ACTIVE") return;
    lock.current = true; setMutation("SUBMITTING"); setMessage("");
    try {
      const added = role === "TEACHER"
        ? await assignClassTeacher(organizationId, classId, selectedUserId)
        : await enrollClassStudent(organizationId, classId, selectedUserId);
      onAdded(added); setSelectedUserId(""); setMutation("SUCCESS"); setMessage(`Đã thêm ${added.displayName} vào lớp.`);
    } catch (error) { setMutation("ERROR"); setMessage(portalErrorMessage(error)); }
    finally { lock.current = false; }
  }

  async function remove(userId: string) {
    if (lock.current) return;
    lock.current = true; setMutation("SUBMITTING"); setMessage("");
    try {
      if (role === "TEACHER") await removeClassTeacher(organizationId, classId, userId);
      else await removeClassStudent(organizationId, classId, userId);
      onRemoved(userId); setConfirmRemove(null); setMutation("SUCCESS"); setMessage(`Đã gỡ ${label} khỏi lớp.`);
    } catch (error) { setMutation("ERROR"); setMessage(portalErrorMessage(error)); }
    finally { lock.current = false; }
  }

  return <section className="admin-member-panel"><div className="admin-panel-heading"><div><p className="portal-eyebrow">{role === "TEACHER" ? "TEACHERS" : "STUDENTS"}</p><h2>{role === "TEACHER" ? "Giáo viên phụ trách" : "Học viên ghi danh"}</h2><p>{members.length} {label}</p></div><Icon size={20} /></div>
    {classroomStatus === "ACTIVE" ? <div className="admin-member-add"><form role="search" onSubmit={search}><label htmlFor={`${role}-class-search`}>Tìm {label} trong trung tâm</label><div><Search size={16} /><input id={`${role}-class-search`} maxLength={80} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Tên hoặc email" /><button type="submit">Tìm</button></div></form>{directory.status === "LOADING" && <p>Đang tải danh bạ…</p>}{directory.status === "ERROR" && <button className="admin-retry-action" type="button" onClick={directory.reload}>Không tải được danh bạ · Thử lại</button>}{directory.status === "SUCCESS" && <div className="admin-member-picker"><label><span>Chọn {label}</span><select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)}><option value="">{candidates.length === 0 ? "Không có thành viên phù hợp" : `Chọn trong ${candidates.length} kết quả`}</option>{candidates.map((candidate) => <option value={candidate.userId} key={candidate.userId}>{candidate.displayName} · {candidate.email}</option>)}</select></label><button className="portal-button portal-button-primary" type="button" onClick={() => void add()} disabled={!selectedUserId || mutation === "SUBMITTING"}><UserPlus size={16} />Thêm</button></div>}</div> : <p className="admin-archived-note">Lớp đã lưu trữ; danh sách chỉ có thể xem.</p>}
    {message && <p className={`admin-mutation-message is-${mutation.toLowerCase()}`} role={mutation === "ERROR" ? "alert" : "status"}>{message}</p>}
    {members.length === 0 ? <div className="teacher-inline-empty"><Icon size={20} /><div><strong>Chưa có {label}</strong><p>Thành viên được thêm từ danh bạ trung tâm.</p></div></div> : <div className="admin-class-members" role="list">{members.map((member) => <article role="listitem" key={member.classMemberId}><span className="admin-member-avatar"><Icon size={16} /></span><div><strong>{member.displayName}</strong><small>{member.email}</small><time dateTime={member.joinedAt}>Tham gia {formatPortalDate(member.joinedAt.slice(0, 10))}</time></div>{classroomStatus === "ACTIVE" && <div>{confirmRemove !== member.userId ? <button type="button" onClick={() => setConfirmRemove(member.userId)} aria-label={`Gỡ ${member.displayName} khỏi lớp`}><UserMinus size={16} />Gỡ</button> : <span className="admin-inline-confirm"><button type="button" onClick={() => setConfirmRemove(null)} disabled={mutation === "SUBMITTING"}>Hủy</button><button type="button" onClick={() => void remove(member.userId)} disabled={mutation === "SUBMITTING"}>Xác nhận</button></span>}</div>}</article>)}</div>}
  </section>;
}
