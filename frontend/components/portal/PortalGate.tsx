"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { usePortalSession } from "./PortalSessionProvider";
import { PortalState } from "./PortalState";
import type { StaffRole } from "@/lib/portal/access";

export function PortalGate({ roles, children }: { roles: StaffRole[]; children: ReactNode }) {
  const session = usePortalSession();
  const router = useRouter();
  const wrongRole = session.status === "AUTHENTICATED"
    && session.activeMembership !== null
    && !roles.includes(session.activeMembership.role);
  useEffect(() => {
    if (wrongRole) router.replace("/portal/access-denied");
  }, [router, wrongRole]);
  if (session.status === "BOOTSTRAPPING") return <PortalState kind="loading" />;
  if (session.status === "ERROR") return <PortalState kind="offline" onRetry={() => void session.retry()} />;
  if (session.status === "UNAUTHENTICATED") return <PortalState kind="signed-out" />;
  if (session.hasNoMemberships) return <PortalState kind="no-organization" />;
  if (session.isStudentOnly) return <PortalState kind="student-only" />;
  if (!session.activeMembership || wrongRole) return <PortalState kind="denied" />;
  return children;
}
