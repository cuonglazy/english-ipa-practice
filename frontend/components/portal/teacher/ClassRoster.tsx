import { Mail, UserRound } from "lucide-react";
import type { ClassMember } from "@/lib/api/types";

export function ClassRoster({ students }: { students: ClassMember[] }) {
  if (students.length === 0) return <div className="teacher-inline-empty"><UserRound size={21} /><div><strong>Chưa có học viên</strong><p>Danh sách sẽ cập nhật khi học viên được thêm vào lớp.</p></div></div>;
  return <div className="teacher-roster" role="table" aria-label="Danh sách học viên">
    <div className="teacher-roster-head" role="row"><span role="columnheader">Học viên</span><span role="columnheader">Email</span><span role="columnheader">Ngày tham gia</span></div>
    {students.map((student) => <div className="teacher-roster-row" role="row" key={student.classMemberId}>
      <span className="teacher-roster-person" role="cell"><i><UserRound size={17} /></i><strong>{student.displayName}</strong></span>
      <span role="cell"><Mail size={15} />{student.email}</span>
      <time role="cell" dateTime={student.joinedAt}>{new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(student.joinedAt))}</time>
    </div>)}
  </div>;
}
