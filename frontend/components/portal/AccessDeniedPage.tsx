"use client";

import { usePortalSession } from "./PortalSessionProvider";
import { PortalState } from "./PortalState";

export function AccessDeniedPage() {
  const session = usePortalSession();
  if (session.status === "BOOTSTRAPPING") return <PortalState kind="loading" />;
  if (session.status === "ERROR") return <PortalState kind="offline" onRetry={() => void session.retry()} />;
  if (session.status === "UNAUTHENTICATED") return <PortalState kind="signed-out" />;
  if (session.hasNoMemberships) return <PortalState kind="no-organization" />;
  if (session.isStudentOnly) return <PortalState kind="student-only" />;
  return <PortalState kind="denied" />;
}
