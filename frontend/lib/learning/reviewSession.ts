import { isSentenceItem, normalizeAnswer } from "../catalog";
import type { ResolvedLearningContent } from "../data/catalogRepository";

export type ReviewActivityKind = "recognition" | "recall" | "listening" | "completion";
export interface ReviewActivity {
  id: string; contentId: string; contentType: "vocabulary" | "sentence"; topicId: string;
  topicLabel: string; level: string; kind: ReviewActivityKind; prompt: string; answer: string;
  acceptedAnswers: string[]; meaning: string; ipa: string; hint: string; explanation: string;
  choices?: string[]; recoveryOf?: string;
}
export interface ReviewOutcome { attempts: number; correct: boolean; revealed: boolean; recovered: boolean; }
export interface ReviewSessionState {
  schemaVersion: 1; id: string; startedAt: number; activityIndex: number; activities: ReviewActivity[];
  outcomes: Record<string, ReviewOutcome>; requeuedContentIds: string[]; completedAt?: number;
}

function hash(value: string) {
  let output = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    output ^= value.charCodeAt(index);
    output = Math.imul(output, 16777619);
  }
  return output >>> 0;
}

export function buildReviewActivities(entries: ResolvedLearningContent[], seed: string): ReviewActivity[] {
  const ordered = [...entries].sort((a, b) => hash(`${seed}:${a.contentId}`) - hash(`${seed}:${b.contentId}`)).slice(0, 10);
  return ordered.map((entry, index) => {
    const item = entry.item;
    const sentence = isSentenceItem(item);
    const source = sentence ? item.sentence : item.word;
    const kind: ReviewActivityKind = sentence ? (index % 2 ? "completion" : "recognition") : index % 3 === 0 ? "listening" : index % 3 === 1 ? "recognition" : "recall";
    const alternatives = ordered.filter((candidate) => candidate.contentId !== entry.contentId).map((candidate) => candidate.item.meaning);
    const choices = [item.meaning, ...alternatives].slice(0, 4).sort((a, b) => hash(`${seed}:${entry.contentId}:${a}`) - hash(`${seed}:${entry.contentId}:${b}`));
    let prompt = kind === "recognition" ? source : item.meaning;
    let answer = kind === "recognition" ? item.meaning : source;
    let acceptedAnswers = kind === "recognition" ? [item.meaning] : sentence ? [item.sentence] : [item.word, ...(item.alternativeForms ?? [])];
    if (kind === "completion") {
      const words = source.split(/\s+/);
      const last = words.pop() ?? source;
      answer = last.replace(/[.,!?;:]$/g, "");
      acceptedAnswers = [answer];
      prompt = `${words.join(" ")} ____${/[?!]$/.test(last) ? last.at(-1) : "."}`;
    }
    return {
      id: `review-${index + 1}-${entry.contentId}`, contentId: entry.contentId, contentType: entry.contentType,
      topicId: entry.topicId, topicLabel: entry.topicLabel, level: item.level ?? "A1", kind, prompt, answer,
      acceptedAnswers, meaning: item.meaning, ipa: item.ipa,
      hint: kind === "recognition" ? "Đọc kỹ nghĩa và ngữ cảnh trước khi chọn." : `Đáp án bắt đầu bằng “${answer.charAt(0)}”.`,
      explanation: sentence && item.structure ? item.structure : item.examples[0] ?? item.meaning,
      choices: kind === "recognition" ? choices : undefined,
    };
  });
}

export function reviewAnswerMatches(value: string, activity: ReviewActivity) {
  return activity.acceptedAnswers.some((answer) => normalizeAnswer(answer) === normalizeAnswer(value));
}

export function queueReviewRecovery(session: ReviewSessionState, activity: ReviewActivity) {
  if (activity.recoveryOf || session.requeuedContentIds.includes(activity.contentId) || session.requeuedContentIds.length >= 2) return session;
  const recovery: ReviewActivity = {
    ...activity,
    id: `review-recovery-${activity.contentId}`,
    kind: "recall",
    prompt: activity.meaning,
    answer: activity.kind === "recognition" ? activity.prompt : activity.answer,
    acceptedAnswers: activity.kind === "recognition" ? [activity.prompt] : activity.acceptedAnswers,
    choices: undefined,
    recoveryOf: activity.id,
  };
  const activities = [...session.activities];
  activities.splice(Math.min(session.activityIndex + 3, activities.length), 0, recovery);
  return { ...session, activities, requeuedContentIds: [...session.requeuedContentIds, activity.contentId] };
}
