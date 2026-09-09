import { Check } from "lucide-react";
import type { ActivityDay } from "./activity";

export function WeeklyActivity({ days }: { days: ActivityDay[] }) {
  return <ol className="v3-week" aria-label="Hoạt động trong 7 ngày gần nhất">
    {days.map((day) => <li key={day.date} className={`${day.active ? "is-active" : ""} ${day.today ? "is-today" : ""}`}>
      <span className="v3-week-mark" aria-hidden="true">{day.active ? <Check size={17} /> : <i />}</span>
      <time dateTime={day.date} aria-current={day.today ? "date" : undefined}><span aria-hidden="true">{day.today ? "Nay" : day.label}</span><span className="v3-sr-only">{day.date}{day.today ? ", hôm nay" : ""}: {day.active ? "đã học" : "chưa có hoạt động"}</span></time>
    </li>)}
  </ol>;
}
