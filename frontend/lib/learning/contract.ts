import type { SkillId } from "../catalog";

export type LearningTarget = "vocabulary" | "sentence" | "skill";
export type SkillPracticeTarget = Exclude<SkillId, "vocabulary">;
export type PracticeModality = "flashcards" | "matching" | "spelling" | "quiz" | "listening" | "speaking";
export type LearnerLifecycle = "new" | "foundation" | "learning" | "adaptive-ready";

export interface PracticeScope {
  target: LearningTarget;
  topic: string;
  skill?: SkillPracticeTarget;
}

export function resolveLearnerLifecycle(contentCount: number, totalAttempts: number): LearnerLifecycle {
  if (contentCount === 0 || totalAttempts < 2) return "new";
  if (contentCount < 8 || totalAttempts < 12) return "foundation";
  if (contentCount < 30 || totalAttempts < 60) return "learning";
  return "adaptive-ready";
}

export function contentSkillForScope(scope: PracticeScope): SkillId {
  if (scope.target === "vocabulary") return "vocabulary";
  if (scope.target === "sentence") return "reading";
  return scope.skill ?? "listening";
}

export function modalityForScope(scope: PracticeScope, selected: PracticeModality): PracticeModality | SkillPracticeTarget {
  return scope.target === "skill" ? scope.skill ?? "listening" : selected;
}

export function itemBelongsToTarget(itemId: string | undefined, target: LearningTarget) {
  if (!itemId || target === "skill") return true;
  return target === "vocabulary" ? itemId.startsWith("vocab-") : itemId.startsWith("sentence-");
}
