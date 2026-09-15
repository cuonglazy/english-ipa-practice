"use client";

import type { ReactNode } from "react";
import { PortalGate } from "../PortalGate";
import { PortalShell } from "../PortalShell";

export function TeacherPageFrame({ children }: { children: ReactNode }) {
  return <PortalGate roles={["TEACHER"]}><PortalShell area="teacher">{children}</PortalShell></PortalGate>;
}
