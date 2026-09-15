"use client";

import { AlertTriangle, Inbox, LoaderCircle, RefreshCw } from "lucide-react";
import { portalErrorMessage } from "@/lib/api/errors";

export function TeacherDataState({
  kind,
  title,
  body,
  error,
  onRetry,
}: {
  kind: "LOADING" | "EMPTY" | "ERROR";
  title?: string;
  body?: string;
  error?: unknown;
  onRetry?: () => void;
}) {
  const Icon = kind === "LOADING" ? LoaderCircle : kind === "EMPTY" ? Inbox : AlertTriangle;
  const defaultTitle = kind === "LOADING" ? "Đang tải dữ liệu" : kind === "EMPTY" ? "Chưa có dữ liệu" : "Không thể tải dữ liệu";
  return <section className="teacher-data-state" aria-live="polite">
    <span><Icon className={kind === "LOADING" ? "is-spinning" : ""} size={22} aria-hidden="true" /></span>
    <div><h2>{title ?? defaultTitle}</h2><p>{error ? portalErrorMessage(error) : body}</p></div>
    {kind === "ERROR" && onRetry && <button className="portal-button portal-button-quiet" type="button" onClick={onRetry}><RefreshCw size={16} />Thử lại</button>}
  </section>;
}
