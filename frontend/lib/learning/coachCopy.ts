import type { DailyLessonActivity, LessonStage } from "./dailyLesson";
import type { CefrLevel } from "../roadmap";
import type { CoachContextModel } from "./coachContext";

export type CoachMoment =
  | "lessonStart"
  | "resume"
  | "stageTransition"
  | "reviewItem"
  | "correct"
  | "recovered"
  | "retry"
  | "hint"
  | "unknown"
  | "restart";

export const coachUiVi = {
  coachName: "EVOLVE Coach",
  stages: { learn: "Learn", use: "Use", remember: "Remember" } satisfies Record<LessonStage, string>,
  actions: {
    hint: "Gợi ý",
    why: "Vì sao?",
    retry: "Thử lại",
    unknown: "Mình chưa biết",
    hear: "Nghe",
    meaning: "Xem nghĩa",
    continue: "Tiếp tục",
    check: "Kiểm tra",
  },
  activityInstruction(activity: DailyLessonActivity) {
    if (activity.kind === "learn-card") return "Làm quen nhanh với nội dung này.";
    if (activity.kind === "reading-choice") return "Chọn nghĩa phù hợp nhất.";
    if (activity.kind === "guided-completion") return "Điền phần còn thiếu theo mẫu.";
    if (activity.kind === "listening") return "Nghe rồi viết lại điều bạn nghe được.";
    if (activity.kind === "writing") return "Viết cách diễn đạt bằng tiếng Anh.";
    return "Nhớ lại mà không nhìn đáp án.";
  },
};

type CoachContext = { reviewCount?: number; stage?: LessonStage };

export function coachCopy(level: CefrLevel, moment: CoachMoment, context: CoachContext = {}) {
  const beginner = level === "A1" || level === "A2";
  const reviewCount = Math.min(context.reviewCount ?? 0, 3);
  const stage = context.stage ? coachUiVi.stages[context.stage] : "phần tiếp theo";

  const simple: Record<CoachMoment, string> = {
    lessonStart: reviewCount > 0
      ? `Bắt đầu nhé. Coach đã thêm ${reviewCount} mục bạn cần ôn vào bài hôm nay.`
      : "Bắt đầu nhé. Bạn sẽ xem, dùng rồi nhớ lại nội dung mới.",
    resume: "Mình học tiếp từ chỗ bạn đã dừng nhé.",
    stageTransition: `Bạn đã sang phần ${stage}. Hãy dùng điều vừa học.`,
    reviewItem: "Bạn từng chưa chắc mục này. Làm chậm một chút nhé.",
    correct: "Đúng rồi. Bạn đang nhớ tốt hơn.",
    recovered: "Tốt lắm! Bạn đã tự sửa được lỗi vừa rồi.",
    retry: "Chưa đúng. Xem gợi ý rồi thử lại nhé.",
    hint: "Dùng gợi ý này rồi trả lời lại nhé.",
    unknown: "Không sao. Xem đáp án, nghe một lần rồi học tiếp.",
    restart: "Mình cùng ôn lại bài hôm nay từ đầu nhé.",
  };

  if (beginner) return simple[moment];

  const independent: Record<CoachMoment, string> = {
    ...simple,
    lessonStart: reviewCount > 0
      ? `Coach đã đưa ${reviewCount} mục cần củng cố vào bài hôm nay. Hãy chú ý cách chúng được dùng trong ngữ cảnh.`
      : "Hôm nay bạn sẽ nhận biết nội dung mới, dùng trong ngữ cảnh rồi tự nhớ lại.",
    stageTransition: `Chuyển sang ${stage}: hãy vận dụng thay vì chỉ nhận biết.`,
    reviewItem: "Mục này từng gây khó cho bạn. Hãy chú ý ngữ cảnh trước khi trả lời.",
    recovered: "Rất tốt. Việc tự phát hiện và sửa lỗi giúp trí nhớ bền hơn.",
  };
  return independent[moment];
}

export function homeCoachCopy(level: CefrLevel, reviewCount: number, learned: number) {
  if (reviewCount > 0) return level === "A1" || level === "A2"
    ? `Coach đã thêm ${Math.min(reviewCount, 3)} mục cần ôn vào bài hôm nay.`
    : `Bài hôm nay ưu tiên ${Math.min(reviewCount, 3)} mục cần củng cố từ các lần học trước.`;
  return learned > 0
    ? "Bài hôm nay nối tiếp những gì bạn đã học gần đây."
    : "Bắt đầu với một bài ngắn, có hướng dẫn từng bước.";
}

export type PersonalizedCoachMoment = "home" | "homeCompleted" | "lessonStart" | "reviewItem" | "completion";

export function personalizedCoachCopy(
  moment: PersonalizedCoachMoment,
  context: CoachContextModel,
  details: { recoveredCount?: number; strengthenedCount?: number; repeatedFailure?: boolean; recentlyRecovered?: boolean } = {},
) {
  if (moment === "homeCompleted") return "Bạn đã hoàn thành bài hôm nay. Hãy để trí nhớ nghỉ và quay lại vào ngày mai nhé.";
  if (moment === "completion") {
    if ((details.recoveredCount ?? 0) > 0) return `Hôm nay bạn đã sửa được ${details.recoveredCount} lỗi từng làm bạn vướng.`;
    if ((details.strengthenedCount ?? 0) > 0) return `Bạn đã nhớ chắc thêm ${details.strengthenedCount} nội dung trong bài hôm nay.`;
    return "Bạn đã hoàn thành bài hôm nay. Ngày mai mình sẽ tiếp tục từ kết quả này.";
  }
  if (moment === "reviewItem") {
    if (details.repeatedFailure) return "Nội dung này từng làm bạn vướng vài lần. Mình thử lại chậm rãi nhé.";
    if (details.recentlyRecovered) return "Bạn đã sửa được nội dung này gần đây. Thử nhớ lại thêm một lần nhé.";
    return "Nội dung này cần được củng cố thêm một chút.";
  }
  if (moment === "lessonStart") {
    if (context.reviewDueCount > 0) return `Hôm nay mình đưa lại ${Math.min(context.reviewDueCount, 3)} nội dung cần củng cố.`;
    if (context.lastLesson?.theme && context.theme && context.lastLesson.theme === context.theme) return `Bài hôm nay tiếp tục chủ đề ${context.theme} từ lần học gần nhất.`;
    return context.learnerState === "new" || context.learnerState === "foundation"
      ? "Mình sẽ giới thiệu nội dung trước, rồi cùng bạn dùng lại từng bước."
      : "Mình bắt đầu bằng một nội dung bạn đã từng làm tốt nhé.";
  }
  if (context.recurringErrorCount > 0) return `Có ${context.recurringErrorCount} nội dung bạn còn hay nhầm. Bài hôm nay sẽ ôn lại vừa đủ.`;
  if (context.lastLesson?.mistakes && context.lastLesson.mistakes > 0) return `Bài gần nhất bạn còn nhầm ${context.lastLesson.mistakes} nội dung. Hôm nay mình sẽ giúp bạn củng cố lại.`;
  if (context.lastLesson?.theme) return `Lần gần nhất bạn đã luyện ${context.lastLesson.theme}. Hôm nay mình tiếp tục từ tiến độ đó.`;
  return context.learnerState === "new" ? "Bắt đầu với một bài ngắn, có hướng dẫn từng bước." : "Bài hôm nay được chọn từ tiến độ học thật của bạn.";
}
