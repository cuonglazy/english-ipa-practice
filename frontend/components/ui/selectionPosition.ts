// Keep the 76 × 44 lookup action inside the visible viewport, including zoom.
export function selectionPosition(x: number, y: number, viewport: { width: number; height: number; left?: number; top?: number }) {
  const left = viewport.left ?? 0, top = viewport.top ?? 0;
  const maxX = left + Math.max(46, viewport.width - 46);
  const maxY = top + Math.max(8, viewport.height - 52);
  return { x: Math.max(left + 46, Math.min(maxX, x)), y: Math.max(top + 8, Math.min(maxY, y)) };
}
