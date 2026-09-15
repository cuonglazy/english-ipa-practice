"use client";

import { GraduationCap, Search, UsersRound } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { getOrganizationDirectory, type DirectoryKind } from "@/lib/api/directories";
import { usePortalSession } from "../PortalSessionProvider";
import { TeacherDataState } from "../teacher/TeacherDataState";
import { useOrganizationResource } from "../teacher/useOrganizationResource";
import { AdminPagination } from "./AdminClasses";
import { AdminPageFrame } from "./AdminPageFrame";

export function AdminDirectory({ kind }: { kind: DirectoryKind }) {
  const session = usePortalSession();
  const organizationId = session.activeMembership?.organizationId ?? "";
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const load = useCallback((activeOrganizationId: string, signal: AbortSignal) => (
    getOrganizationDirectory(activeOrganizationId, kind, page, 20, query, signal)
  ), [kind, page, query]);
  const resource = useOrganizationResource(organizationId, session.organizationRevision, load);
  const students = kind === "students";
  const Icon = students ? GraduationCap : UsersRound;
  const label = students ? "Học viên" : "Giáo viên";

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setQuery(searchInput.trim());
  }

  return <AdminPageFrame>
    <header className="admin-page-heading"><div><p className="portal-eyebrow">{students ? "STUDENTS" : "TEACHERS"}</p><h1>{label} trong trung tâm</h1><p>Danh bạ thành viên theo vai trò tổ chức hiện tại.</p></div><span className="teacher-heading-icon"><Icon size={22} /></span></header>
    <form className="admin-directory-search" role="search" onSubmit={search}><label htmlFor={`${kind}-query`}>Tìm theo tên hoặc email</label><div><Search size={18} /><input id={`${kind}-query`} maxLength={80} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={`Tìm ${label.toLowerCase()}…`} /><button className="portal-button portal-button-primary" type="submit">Tìm kiếm</button></div>{query && <button type="button" onClick={() => { setSearchInput(""); setQuery(""); setPage(0); }}>Xóa bộ lọc “{query}”</button>}</form>
    <section className="admin-section-heading"><div><p className="portal-eyebrow">DIRECTORY</p><h2>{query ? `Kết quả cho “${query}”` : `Tất cả ${label.toLowerCase()}`}</h2></div>{resource.status === "SUCCESS" && <span>{resource.data.totalElements} thành viên</span>}</section>
    {resource.status === "LOADING" && <TeacherDataState kind="LOADING" body={`Đang tải danh sách ${label.toLowerCase()}.`} />}
    {resource.status === "ERROR" && <TeacherDataState kind="ERROR" error={resource.error} onRetry={resource.reload} />}
    {resource.status === "SUCCESS" && resource.data.content.length === 0 && <TeacherDataState kind="EMPTY" title={`Không tìm thấy ${label.toLowerCase()}`} body={query ? "Thử tên hoặc email khác." : "Chưa có thành viên phù hợp trong trung tâm."} />}
    {resource.status === "SUCCESS" && resource.data.content.length > 0 && <><div className="admin-directory-table" role="table" aria-label={`Danh sách ${label.toLowerCase()}`}><div className="admin-directory-head" role="row"><span role="columnheader">Thành viên</span><span role="columnheader">Email</span><span role="columnheader">Vai trò</span></div>{resource.data.content.map((member) => <div className="admin-directory-row" role="row" key={member.membershipId}><span className="admin-directory-person" role="cell"><i><Icon size={17} /></i><strong>{member.displayName}</strong></span><span role="cell">{member.email}</span><span role="cell"><b className={`admin-role-badge is-${member.organizationRole.toLowerCase()}`}>{member.organizationRole}</b></span></div>)}</div><AdminPagination page={resource.data.page} totalPages={resource.data.totalPages} onPage={setPage} label={`Phân trang ${label.toLowerCase()}`} /></>}
  </AdminPageFrame>;
}
