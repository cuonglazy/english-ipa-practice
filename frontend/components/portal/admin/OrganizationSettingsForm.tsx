"use client";

import { Save } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { updateOrganization } from "@/lib/api/organizations";
import { portalErrorMessage, portalFieldError } from "@/lib/api/errors";
import type { OrganizationDetail } from "@/lib/api/types";

const COMMON_TIMEZONES = ["UTC", "Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Tokyo", "Europe/London", "America/New_York"];

export function OrganizationSettingsForm({ organization: initial }: { organization: OrganizationDetail }) {
  const [organization, setOrganization] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [countryCode, setCountryCode] = useState(initial.countryCode ?? "");
  const [state, setState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const lock = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setState("SUBMITTING"); setMessage(""); setFieldErrors({});
    try {
      const updated = await updateOrganization(organization.id, {
        name: name.trim(),
        timezone: timezone.trim(),
        countryCode: countryCode.trim().toUpperCase(),
      });
      setOrganization(updated); setName(updated.name); setTimezone(updated.timezone); setCountryCode(updated.countryCode ?? "");
      setState("SUCCESS"); setMessage("Đã lưu cài đặt trung tâm.");
    } catch (error) {
      setState("ERROR"); setMessage(portalErrorMessage(error)); setFieldErrors({ name: portalFieldError(error, "name") ?? "", timezone: portalFieldError(error, "timezone") ?? "", countryCode: portalFieldError(error, "countryCode") ?? "" });
    } finally { lock.current = false; }
  }

  const unchanged = name.trim() === organization.name && timezone.trim() === organization.timezone && countryCode.trim().toUpperCase() === (organization.countryCode ?? "");
  return <section className="admin-settings-panel"><div className="admin-settings-readonly" aria-label="Thông tin chỉ đọc"><div><small>Slug</small><code>{organization.slug}</code></div><div><small>Trạng thái</small><span className={`admin-organization-status is-${organization.status.toLowerCase()}`}><i aria-hidden="true">{organization.status === "ACTIVE" ? "✓" : "!"}</i>{organization.status === "ACTIVE" ? "Đang hoạt động" : "Tạm ngưng"}</span></div></div><form className="admin-settings-form" onSubmit={submit} noValidate><fieldset disabled={state === "SUBMITTING"}><label><span>Tên trung tâm</span><input required minLength={2} maxLength={160} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name)} />{fieldErrors.name && <small>{fieldErrors.name}</small>}</label><label><span>Múi giờ</span><input required maxLength={64} list="evolve-timezones" value={timezone} onChange={(event) => setTimezone(event.target.value)} placeholder="Asia/Ho_Chi_Minh" aria-invalid={Boolean(fieldErrors.timezone)} /><datalist id="evolve-timezones">{COMMON_TIMEZONES.map((value) => <option value={value} key={value} />)}</datalist>{fieldErrors.timezone && <small>{fieldErrors.timezone}</small>}</label><label><span>Mã quốc gia <small>ISO 2 ký tự</small></span><input maxLength={2} pattern="[A-Za-z]{2}" value={countryCode} onChange={(event) => setCountryCode(event.target.value)} placeholder="VN" aria-invalid={Boolean(fieldErrors.countryCode)} />{fieldErrors.countryCode && <small>{fieldErrors.countryCode}</small>}</label></fieldset><div className="admin-form-actions"><button className="portal-button portal-button-primary" type="submit" disabled={!name.trim() || !timezone.trim() || unchanged || state === "SUBMITTING"}>{state === "SUBMITTING" ? <><span className="portal-spinner" />Đang lưu…</> : <><Save size={17} />Lưu thay đổi</>}</button></div>{message && <p className={`admin-mutation-message is-${state.toLowerCase()}`} role={state === "ERROR" ? "alert" : "status"}>{message}</p>}</form></section>;
}
