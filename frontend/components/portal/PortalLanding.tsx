"use client";

import { ArrowUpRight, BookOpenCheck, Building2, CalendarCheck, ShieldCheck } from "lucide-react";
import { PortalGate } from "./PortalGate";
import { PortalShell } from "./PortalShell";
import { usePortalSession } from "./PortalSessionProvider";

export function PortalLanding({ area }: { area: "teacher" | "admin" }) {
  const session = usePortalSession();
  const roles = area === "teacher" ? ["TEACHER"] as const : ["OWNER", "ADMIN"] as const;
  return <PortalGate roles={[...roles]}>
    <PortalShell area={area}>
      <div className="portal-page-heading">
        <div><p className="portal-eyebrow">OVERVIEW</p><h1>Xin chào, {session.user?.displayName}.</h1><p>{area === "teacher" ? "Không gian giảng dạy của bạn đã sẵn sàng." : "Không gian quản trị trung tâm đã sẵn sàng."}</p></div>
        <span className="portal-foundation-badge"><ShieldCheck size={17} />Secure workspace</span>
      </div>
      <section className="portal-foundation-card">
        <div className="portal-foundation-copy">
          <span className="portal-feature-icon">{area === "teacher" ? <BookOpenCheck size={24} /> : <Building2 size={24} />}</span>
          <p className="portal-eyebrow">PORTAL FOUNDATION</p>
          <h2>{area === "teacher" ? "Sẵn sàng cho lớp học và điểm danh" : "Sẵn sàng cho vận hành trung tâm"}</h2>
          <p>{area === "teacher" ? "My Classes và Attendance sẽ được nối vào API đã bảo vệ ở giai đoạn Teacher Portal tiếp theo." : "Classes, Students, Teachers và Invitations sẽ được mở trong giai đoạn Admin Portal tiếp theo."}</p>
        </div>
        <div className="portal-foundation-status" aria-label="Trạng thái nền tảng">
          <div><ShieldCheck size={18} /><span><strong>Phiên bảo mật</strong><small>Đã xác thực</small></span></div>
          <div><Building2 size={18} /><span><strong>Ngữ cảnh trung tâm</strong><small>{session.activeMembership?.organizationName}</small></span></div>
          <div><CalendarCheck size={18} /><span><strong>Vai trò hiện tại</strong><small>{session.activeMembership?.role}</small></span></div>
        </div>
      </section>
      <p className="portal-phase-note"><ArrowUpRight size={16} />Đây là landing foundation của Phase 8.6A; chưa hiển thị dữ liệu nghiệp vụ hoặc số liệu mô phỏng.</p>
    </PortalShell>
  </PortalGate>;
}
