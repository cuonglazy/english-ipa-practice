"use client";

import { MailPlus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { createOrganizationInvitation } from "@/lib/api/organizations";
import { portalErrorMessage, portalFieldError } from "@/lib/api/errors";
import type { CreateInvitationInput, OrganizationInvitation } from "@/lib/api/types";
import { INVITABLE_ORGANIZATION_ROLES } from "@/lib/portal/admin";

const ROLE_LABELS: Record<CreateInvitationInput["role"], string> = { ADMIN: "Quản trị viên", TEACHER: "Giáo viên", STUDENT: "Học viên" };

export function InvitationForm({ organizationId, onCreated }: { organizationId: string; onCreated: (invitation: OrganizationInvitation) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CreateInvitationInput["role"]>("TEACHER");
  const [state, setState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const lock = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setState("SUBMITTING"); setMessage(""); setEmailError("");
    try {
      const invitation = await createOrganizationInvitation(organizationId, { email: email.trim(), role });
      setState("SUCCESS"); setMessage(`Đã gửi lời mời ${ROLE_LABELS[role].toLowerCase()} tới ${invitation.email}.`); setEmail("");
      onCreated(invitation);
    } catch (error) {
      setState("ERROR"); setMessage(portalErrorMessage(error)); setEmailError(portalFieldError(error, "email") ?? "");
    } finally { lock.current = false; }
  }

  return <section id="new-invitation" className="admin-form-panel"><div className="admin-panel-heading"><div><p className="portal-eyebrow">NEW INVITATION</p><h2>Mời thành viên</h2><p>Owner không thể được cấp qua lời mời.</p></div><MailPlus size={21} /></div><form className="admin-invitation-form" onSubmit={submit} noValidate><fieldset disabled={state === "SUBMITTING"}><label><span>Email</span><input type="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(emailError)} />{emailError && <small>{emailError}</small>}</label><label><span>Vai trò</span><select value={role} onChange={(event) => setRole(event.target.value as CreateInvitationInput["role"])}>{INVITABLE_ORGANIZATION_ROLES.map((value) => <option value={value} key={value}>{ROLE_LABELS[value]}</option>)}</select></label></fieldset><button className="portal-button portal-button-primary" type="submit" disabled={!email.trim() || state === "SUBMITTING"}>{state === "SUBMITTING" ? <><span className="portal-spinner" />Đang gửi…</> : <><MailPlus size={17} />Gửi lời mời</>}</button>{message && <p className={`admin-mutation-message is-${state.toLowerCase()}`} role={state === "ERROR" ? "alert" : "status"}>{message}</p>}</form></section>;
}
