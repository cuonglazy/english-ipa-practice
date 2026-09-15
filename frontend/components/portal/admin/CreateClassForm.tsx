"use client";

import { BookPlus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { createClassroom } from "@/lib/api/classrooms";
import { portalErrorMessage, portalFieldError } from "@/lib/api/errors";
import type { ClassroomDetail } from "@/lib/api/types";
import { validClassDateRange } from "@/lib/portal/admin";

export function CreateClassForm({ organizationId, onCreated }: { organizationId: string; onCreated: (classroom: ClassroomDetail) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [state, setState] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (!validClassDateRange(startDate, endDate)) {
      setState("ERROR");
      setMessage("Ngày bắt đầu không được sau ngày kết thúc.");
      setFieldErrors({ endDate: "Chọn ngày kết thúc bằng hoặc sau ngày bắt đầu." });
      return;
    }
    inFlight.current = true;
    setState("SUBMITTING");
    setMessage("");
    setFieldErrors({});
    try {
      const created = await createClassroom(organizationId, {
        name: name.trim(),
        code: code.trim() || undefined,
        description: description.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setState("SUCCESS");
      setMessage(`Đã tạo lớp ${created.name} với mã ${created.code}.`);
      setName(""); setCode(""); setDescription(""); setStartDate(""); setEndDate("");
      onCreated(created);
    } catch (error) {
      setState("ERROR");
      setMessage(portalErrorMessage(error));
      setFieldErrors({
        name: portalFieldError(error, "name") ?? "",
        code: portalFieldError(error, "code") ?? "",
        description: portalFieldError(error, "description") ?? "",
        startDate: portalFieldError(error, "startDate") ?? "",
        endDate: portalFieldError(error, "endDate") ?? "",
      });
    } finally { inFlight.current = false; }
  }

  return <section id="new-class" className="admin-form-panel"><div className="admin-panel-heading"><div><p className="portal-eyebrow">NEW CLASS</p><h2>Tạo lớp học</h2><p>Mã lớp có thể để trống để EVOLVE tự tạo.</p></div><BookPlus size={21} /></div>
    <form className="admin-form-grid" onSubmit={submit} noValidate>
      <fieldset disabled={state === "SUBMITTING"}>
        <label><span>Tên lớp</span><input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name)} />{fieldErrors.name && <small>{fieldErrors.name}</small>}</label>
        <label><span>Mã lớp <small>không bắt buộc</small></span><input maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} placeholder="VD: A1-EVENING" aria-invalid={Boolean(fieldErrors.code)} />{fieldErrors.code && <small>{fieldErrors.code}</small>}</label>
        <label className="is-wide"><span>Mô tả <small>không bắt buộc</small></span><textarea maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={Boolean(fieldErrors.description)} />{fieldErrors.description && <small>{fieldErrors.description}</small>}</label>
        <label><span>Ngày bắt đầu <small>không bắt buộc</small></span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} aria-invalid={Boolean(fieldErrors.startDate)} />{fieldErrors.startDate && <small>{fieldErrors.startDate}</small>}</label>
        <label><span>Ngày kết thúc <small>không bắt buộc</small></span><input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} aria-invalid={Boolean(fieldErrors.endDate)} />{fieldErrors.endDate && <small>{fieldErrors.endDate}</small>}</label>
      </fieldset>
      <div className="admin-form-actions"><button className="portal-button portal-button-primary" type="submit" disabled={!name.trim() || state === "SUBMITTING"}>{state === "SUBMITTING" ? <><span className="portal-spinner" />Đang tạo…</> : <><BookPlus size={17} />Tạo lớp</>}</button></div>
      {message && <p className={`admin-mutation-message is-${state.toLowerCase()}`} role={state === "ERROR" ? "alert" : "status"}>{message}</p>}
    </form>
  </section>;
}
