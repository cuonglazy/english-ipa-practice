"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { PortalState } from "./PortalState";
import { usePortalSession } from "./PortalSessionProvider";

export function OrganizationSelector() {
  const session = usePortalSession();
  const router = useRouter();
  if (session.status === "BOOTSTRAPPING") return <PortalState kind="loading" />;
  if (session.status === "ERROR") return <PortalState kind="offline" onRetry={() => void session.retry()} />;
  if (session.status === "UNAUTHENTICATED") return <PortalState kind="signed-out" />;
  if (session.hasNoMemberships) return <PortalState kind="no-organization" />;
  if (session.isStudentOnly) return <PortalState kind="student-only" />;

  function select(organizationId: string) {
    const destination = session.selectOrganization(organizationId);
    router.replace(destination);
  }

  return <main className="portal-selector-page">
    <header className="portal-selector-header">
      <Link href={session.activeMembership ? session.destination() : "/portal"} className="portal-back-link"><ArrowLeft size={17} />Quay lại</Link>
      <div className="portal-login-brand"><Image src="/Evolve-logo.png" width={38} height={38} alt="" unoptimized /><span><strong>EVOLVE</strong><small>Center Portal</small></span></div>
      <button className="portal-button portal-button-quiet" type="button" onClick={() => void session.signOut()}><LogOut size={17} />Đăng xuất</button>
    </header>
    <section className="portal-selector-content">
      <p className="portal-eyebrow">ORGANIZATION CONTEXT</p>
      <h1>Chọn trung tâm bạn muốn làm việc</h1>
      <p>Mỗi trung tâm có dữ liệu và quyền riêng. Việc chọn ở đây không thay thế kiểm tra quyền từ backend.</p>
      <div className="portal-organization-list">
        {session.staffMemberships.map((membership) => {
          const active = membership.organizationId === session.activeMembership?.organizationId;
          return <button type="button" onClick={() => select(membership.organizationId)} key={membership.organizationId}>
            <span className="portal-feature-icon"><Building2 size={22} /></span>
            <span><strong>{membership.organizationName}</strong><small>{membership.role}</small></span>
            {active ? <CheckCircle2 className="portal-selected-check" size={21} /> : <ArrowRight size={20} />}
          </button>;
        })}
      </div>
    </section>
  </main>;
}
