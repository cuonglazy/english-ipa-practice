import { selectedLookupText } from "./core";

const EXCLUDED = 'input, textarea, select, button, a, form, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="dialog"], [draggable="true"], [data-lookup-ignore="true"], .topic-card-grid, .option-grid, .quiz-choice-grid, .grammar-answer-grid, .lesson-choice-grid';
const elementFor = (node: Node | null) => node?.nodeType === 1 ? node as Element : node?.parentElement;

export function readLookupSelection(selection: Selection | null, root: HTMLElement | null) {
  if (!root || !selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const anchor = elementFor(selection.anchorNode), focus = elementFor(selection.focusNode);
  if (!anchor || !focus || !root.contains(anchor) || !root.contains(focus) || anchor.closest(EXCLUDED) || focus.closest(EXCLUDED)) return null;
  const text = selectedLookupText(selection.toString());
  if (!text) return null;
  const range = selection.getRangeAt(0);
  // Reject selections crossing an answer control even when their endpoints are safe.
  for (const excluded of root.querySelectorAll(EXCLUDED)) if (range.intersectsNode(excluded)) return null;
  const rect = range.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return { text, x: rect.left + rect.width / 2, y: rect.bottom + 8 };
}
