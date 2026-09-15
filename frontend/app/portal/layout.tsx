import type { ReactNode } from "react";
import { PortalSessionProvider } from "@/components/portal/PortalSessionProvider";
import "./portal.css";

export default function PortalLayout({ children }: { children: ReactNode }) {
  return <div className="portal-root"><PortalSessionProvider>{children}</PortalSessionProvider></div>;
}
