import { Check, Clock3, Layers3 } from "lucide-react";
import { ActionLink, Badge, InlineState, Progress } from "./Primitives";

export interface LessonPreviewData {
  title: string; objective: string; level: string; minutes: number;
  activityCount: number; current: number; completed: boolean;
}

export function DailyLessonPreview({ lesson, ready, error, onRetry, compact = false }: { lesson: LessonPreviewData; ready: boolean; error?: boolean; onRetry: () => void; compact?: boolean }) {
  return <section className={`v3-lesson-preview ${compact ? "is-compact" : ""} ${lesson.completed ? "is-complete" : ""}`} aria-labelledby={ready && !error ? "today-lesson-title" : undefined} aria-label={!ready || error ? "Bài học hôm nay" : undefined} aria-busy={!ready && !error}>
    {error ? <InlineState kind="error" title="Chưa tải được bài hôm nay" action={<button className="btn-secondary" onClick={onRetry}>Thử lại</button>}>Bạn có thể thử lại; tiến độ học vẫn được giữ nguyên.</InlineState> : !ready ? <InlineState kind="loading" title="Đang chuẩn bị bài hôm nay">Chọn nội dung phù hợp với hành trình của bạn.</InlineState> : <>
      <div className="v3-lesson-copy">
        <div className="v3-lesson-label"><p className="v3-eyebrow">Today&apos;s Lesson</p><Badge>{lesson.level}</Badge>{lesson.completed && <span className="v3-complete-label"><Check size={15} aria-hidden="true" />Đã hoàn thành</span>}</div>
        <h2 id="today-lesson-title">{lesson.title}</h2>
        <p className="v3-lesson-objective">{lesson.objective}</p>
        <div className="v3-lesson-facts"><span><Clock3 size={16} aria-hidden="true" />~{lesson.minutes} phút</span><span><Layers3 size={16} aria-hidden="true" />{lesson.activityCount} hoạt động</span></div>
        {!lesson.completed && lesson.current > 0 && <Progress value={lesson.current} total={lesson.activityCount} label="Hoạt động đã hoàn thành" />}
        <div className="v3-lesson-cta"><ActionLink variant="primary" href={lesson.completed && !compact ? "/review" : "/learn/daily"}>{lesson.completed ? compact ? "Ôn lại bài hôm nay" : "Ôn phần cần nhớ" : lesson.current > 0 ? "Học tiếp" : "Bắt đầu bài học"}</ActionLink><span>{lesson.completed ? "Một bước nhỏ, một ngày tốt hơn." : "Học từng bước, theo nhịp của bạn."}</span></div>
      </div>
      <ol className="v3-lesson-arc" aria-label="Learn → Use → Remember">
        {[{ title: "Learn", copy: "Làm quen" }, { title: "Use", copy: "Thử sử dụng" }, { title: "Remember", copy: "Nhớ lại" }].map((stage, index) => <li key={stage.title}><span aria-hidden="true">{lesson.completed ? <Check size={15} /> : `0${index + 1}`}</span><div><strong>{stage.title}</strong><small>{stage.copy}</small></div></li>)}
      </ol>
    </>}
  </section>;
}
