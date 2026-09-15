"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePortalSession } from "./PortalSessionProvider";
import { PortalState } from "./PortalState";

export function PortalRouter() {
  const session = usePortalSession();
  const router = useRouter();
  useEffect(() => {
    if (session.status === "AUTHENTICATED") router.replace(session.destination());
    if (session.status === "UNAUTHENTICATED") router.replace("/portal/login");
  }, [router, session]);
  if (session.status === "ERROR") return <PortalState kind="offline" onRetry={() => void session.retry()} />;
  if (session.status === "UNAUTHENTICATED") return <PortalState kind="signed-out" />;
  return <PortalState kind="loading" />;
}
