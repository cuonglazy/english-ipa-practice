"use client";

import Link from "next/link";
import { ArrowLeft, Languages } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { InlineState } from "./Primitives";

// Presentation only: progress is supplied by the existing session controller.
export function LearningTopbar({ title, href, index, total, progress }: { title: string; href: string; index: number; total: number; progress: number }) {
  return <header className="learning-topbar" data-lookup-ignore="true">
    <Link className="v3-icon-button" href={href} aria-label="Rời bài học, giữ tiến độ"><ArrowLeft size={19} /></Link>
    <div className="learning-topbar-title"><small>Bài học của bạn</small><strong>{title}</strong></div>
    <span className="learning-counter" aria-label={`Hoạt động ${index} trên ${total}`}>{index} / {total}</span>
    <button className="v3-icon-button" aria-label="Mở Quick Translate" aria-haspopup="dialog" title="Tra từ & dịch nhanh" onClick={() => document.querySelector<HTMLButtonElement>(".v3-topbar .v3-lookup-launcher")?.click()}><Languages size={19} /></button>
    <progress value={progress} max={100} aria-label="Tiến độ bài học" />
  </header>;
}

export function LearningState({ title, children, kind = "empty", action }: { title: string; children?: ReactNode; kind?: "loading" | "error" | "empty"; action?: ReactNode }) {
  return <main className="page-wrap learning-v3 learning-state"><InlineState title={title} kind={kind} action={action}>{children}</InlineState></main>;
}

// Move reading focus, without opening the mobile keyboard or altering answers.
export function useActivityFocus(activityId?: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!activityId) return;
    const frame = requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [activityId]);
  return ref;
}

// The visual viewport can shrink independently of CSS vh when a phone keyboard opens.
// CSS variables are scoped to the sheet/chat element; no global layout or storage writes.
export function useLearningViewport<T extends HTMLElement>(active = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !active) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = ref.current;
        if (!element) return;
        element.style.setProperty("--learning-viewport-height", `${viewport.height}px`);
        element.style.setProperty("--learning-viewport-top", `${viewport.offsetTop}px`);
        element.style.setProperty("--learning-keyboard-inset", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { cancelAnimationFrame(frame); viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, [active]);
  return ref;
}
