"use client";

import type { ReactNode } from "react";
import { PortalGate } from "../PortalGate";
import { PortalShell } from "../PortalShell";

export function AdminPageFrame({ children }: { children: ReactNode }) {
  return <PortalGate roles={["OWNER", "ADMIN"]}><PortalShell area="admin">{children}</PortalShell></PortalGate>;
}
