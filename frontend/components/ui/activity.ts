export interface ActivityDay { date: string; label: string; active: boolean; today: boolean; }

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Read-only, rolling seven calendar days. This is not the streak/Mastery calculation. */
export function buildActivityDays(timestamps: number[], completedDates: string[], now = new Date()): ActivityDay[] {
  const active = new Set(completedDates);
  for (const timestamp of timestamps) {
    if (Number.isFinite(timestamp) && timestamp <= now.getTime()) active.add(localDay(new Date(timestamp)));
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() - 6 + index);
    const key = localDay(date);
    return { date: key, label: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][date.getDay()], active: active.has(key), today: index === 6 };
  });
}
