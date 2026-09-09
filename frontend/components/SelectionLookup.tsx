"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { readLookupSelection } from "@/lib/lookup/selection";
import { selectionPosition } from "@/components/ui/selectionPosition";

export function SelectionLookup({ onLookup }: { onLookup: (text: string) => void }) {
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let frame = 0;
    let dragging = false;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const result = readLookupSelection(window.getSelection(), document.querySelector<HTMLElement>("[data-lookup-content]"));
        const viewport = window.visualViewport;
        setSelection(result && !dragging ? { ...result, ...selectionPosition(result.x, result.y, { width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight, left: viewport?.offsetLeft, top: viewport?.offsetTop }) } : null);
      });
    };
    const hide = () => setSelection(null);
    const dragStart = () => { dragging = true; hide(); };
    const dragEnd = () => { dragging = false; hide(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") hide(); };
    document.addEventListener("selectionchange", update);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", hide);
    window.visualViewport?.addEventListener("resize", hide);
    document.addEventListener("dragstart", dragStart);
    document.addEventListener("dragend", dragEnd);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("selectionchange", update); document.removeEventListener("scroll", hide, true); document.removeEventListener("keydown", escape); window.removeEventListener("resize", hide); window.visualViewport?.removeEventListener("resize", hide); document.removeEventListener("dragstart", dragStart); document.removeEventListener("dragend", dragEnd); };
  }, []);
  useEffect(() => {
    const lookup = (event: KeyboardEvent) => {
      if (selection && event.altKey && event.key === "Enter") { event.preventDefault(); onLookup(selection.text); setSelection(null); }
    };
    document.addEventListener("keydown", lookup);
    return () => document.removeEventListener("keydown", lookup);
  }, [selection, onLookup]);
  return selection && <button className="selection-lookup" aria-label="Tra nội dung đã chọn" aria-keyshortcuts="Alt+Enter" title="Tra nội dung đã chọn (Alt + Enter)" style={{ left: selection.x, top: selection.y }} onPointerDown={(event) => event.preventDefault()} onClick={() => { onLookup(selection.text); setSelection(null); }}><Search size={15} /> Tra</button>;
}
