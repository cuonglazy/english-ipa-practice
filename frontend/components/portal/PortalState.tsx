"use client";

import Link from "next/link";
import { AlertTriangle, Building2, LoaderCircle, RefreshCw, ShieldX } from "lucide-react";

type StateKind = "loading" | "offline" | "signed-out" | "no-organization" | "student-only" | "denied";

const copy: Record<StateKind, { title: string; body: string }> = {
  loading: { title: "Đang mở không gian làm việc", body: "EVOLVE đang xác minh phiên đăng nhập an toàn của bạn." },
  offline: { title: "Chưa thể kết nối", body: "EVOLVE Center đang tạm thời không phản hồi. Dữ liệu học cá nhân của bạn không bị ảnh hưởng." },
  "signed-out": { title: "Bạn cần đăng nhập", body: "Đăng nhập bằng tài khoản nhân sự của trung tâm để tiếp tục." },
  "no-organization": { title: "Chưa có trung tâm", body: "Tài khoản này chưa được thêm vào trung tâm nào. Hãy liên hệ quản trị viên của bạn." },
  "student-only": { title: "Không có quyền nhân sự", body: "You do not have staff access to the EVOLVE Center Portal." },
  denied: { title: "Không thể mở khu vực này", body: "Vai trò hiện tại của bạn không có quyền truy cập khu vực đã chọn." },
};

export function PortalState({ kind, onRetry }: { kind: StateKind; onRetry?: () => void }) {
  const Icon = kind === "loading" ? LoaderCircle : kind === "offline" ? AlertTriangle : kind === "no-organization" ? Building2 : ShieldX;
  return <main className="portal-state" aria-live="polite">
    <div className="portal-state-icon"><Icon className={kind === "loading" ? "is-spinning" : ""} size={25} aria-hidden="true" /></div>
    <p className="portal-eyebrow">EVOLVE CENTER</p>
    <h1>{copy[kind].title}</h1>
    <p>{copy[kind].body}</p>
    <div className="portal-state-actions">
      {kind === "offline" && onRetry && <button className="portal-button portal-button-primary" type="button" onClick={onRetry}><RefreshCw size={17} />Thử lại</button>}
      {kind === "signed-out" && <Link className="portal-button portal-button-primary" href="/portal/login">Đến trang đăng nhập</Link>}
      {kind !== "loading" && <Link className="portal-button portal-button-quiet" href="/">Về ứng dụng học</Link>}
    </div>
  </main>;
}
