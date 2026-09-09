import Link from "next/link";
import { ArrowRight, LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Small presentation-only primitives. Existing learning controls keep their APIs.
export function Badge({ children }: { children: ReactNode }) {
  return <span className="v3-badge">{children}</span>;
}

export function ActionLink({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" | "quiet" }) {
  return <Link href={href} className={variant === "quiet" ? "v3-text-link" : `btn-${variant}`}><span>{children}</span><ArrowRight size={17} aria-hidden="true" /></Link>;
}

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button {...props} type={props.type ?? "button"} className={`v3-icon-button ${className}`} aria-label={label} title={label}>{children}</button>;
}

export function SectionHeading({ id, eyebrow, title, children }: { id: string; eyebrow?: string; title: string; children?: ReactNode }) {
  return <header className="v3-section-heading"><div>{eyebrow && <p className="v3-eyebrow">{eyebrow}</p>}<h2 id={id}>{title}</h2></div>{children}</header>;
}

export function Progress({ value, total, label }: { value: number; total: number; label: string }) {
  const max = Number.isFinite(total) ? Math.max(1, total) : 1;
  const current = Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
  return <div className="v3-progress"><span>{label}<strong>{current} / {max}</strong></span><progress max={max} value={current} aria-label={label} /></div>;
}

export function InlineState({ kind = "empty", title, children, action }: { kind?: "empty" | "loading" | "error"; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className={`v3-state is-${kind}`} role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}>
    {kind === "loading" && <LoaderCircle className="v3-spinner" size={20} aria-hidden="true" />}
    <div><strong>{title}</strong>{children && <p>{children}</p>}</div>{action}
  </div>;
}
