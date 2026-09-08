import { deriveMasteryStatus } from "./mastery";
import type { ContentProgress, PracticeResult } from "../storage";

export const ERROR_PRIORITY_WEIGHTS = Object.freeze({
  recentFailure: 2,
  latestAttemptWrong: 4,
  repeatedFailureSession: 3,
  unknown: 2,
  failedRecovery: 4,
  laterSuccessReduction: 2,
  recoveredReduction: 5,
  masteredReduction: 8,
  recentWindowDays: 14,
});

export interface ContentErrorMemory {
  contentId: string;
  totalFailures: number;
  recentFailures: number;
  failureSessionCount: number;
  unknownCount: number;
  firstAttemptIncorrectCount: number;
  secondAttemptIncorrectCount: number;
  correctedAfterHintCount: number;
  correctedAfterExplanationCount: number;
  recoveredCount: number;
  failedRecoveryCount: number;
  lastFailureAt?: number;
  lastRecoveryAt?: number;
  lastSuccessAt?: number;
  recurring: boolean;
  recentlyRecovered: boolean;
  successfulRecallAfterFailure: boolean;
  stabilized: boolean;
  priority: number;
  reasons: string[];
}

export interface ErrorIntelligenceSnapshot {
  byContent: Record<string, ContentErrorMemory>;
  recurring: ContentErrorMemory[];
  recoveredRecently: ContentErrorMemory[];
}

function attemptSession(result: PracticeResult) {
  if (result.lessonSessionId) return result.lessonSessionId;
  return new Date(result.createdAt).toISOString().slice(0, 10);
}

function attemptNumber(result: PracticeResult) {
  if (result.attemptNumber) return result.attemptNumber;
  const match = result.id.match(/:attempt:(\d+)$/);
  return match ? Number(match[1]) : undefined;
}

export function buildErrorIntelligence(
  results: PracticeResult[],
  progress: Record<string, ContentProgress>,
  now: number,
): ErrorIntelligenceSnapshot {
  const cutoff = now - ERROR_PRIORITY_WEIGHTS.recentWindowDays * 24 * 60 * 60 * 1000;
  const groups = new Map<string, PracticeResult[]>();
  results.filter((result) => result.contentId).forEach((result) => {
    const contentId = result.contentId!;
    groups.set(contentId, [...(groups.get(contentId) ?? []), result]);
  });

  const byContent: Record<string, ContentErrorMemory> = {};
  for (const [contentId, attempts] of groups) {
    const ordered = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
    const failures = ordered.filter((attempt) => !attempt.correct);
    if (!failures.length) continue;
    const recoveries = ordered.filter((attempt) => attempt.correct && attempt.recovered);
    const failedRecoveries = failures.filter((attempt) => attempt.errorSignal === "failed-recovery");
    const unknown = failures.filter((attempt) => attempt.errorSignal === "unknown" || attempt.supportUsed?.includes("unknown"));
    const firstAttemptIncorrect = failures.filter((attempt) => attemptNumber(attempt) === 1);
    const secondAttemptIncorrect = failures.filter((attempt) => attemptNumber(attempt) === 2);
    const correctedAfterHint = ordered.filter((attempt) => attempt.correct && attempt.supportUsed?.includes("hint"));
    const correctedAfterExplanation = ordered.filter((attempt, index) => attempt.correct && (
      attempt.supportUsed?.includes("explanation")
      || ordered.slice(0, index).some((earlier) => (
        !earlier.correct
        && earlier.lessonSessionId === attempt.lessonSessionId
        && earlier.supportUsed?.includes("explanation")
      ))
    ));
    const recentFailures = failures.filter((attempt) => attempt.createdAt >= cutoff);
    const failureSessionCount = new Set(failures.map(attemptSession)).size;
    const last = ordered.at(-1)!;
    const lastFailureAt = failures.at(-1)?.createdAt;
    const lastRecoveryAt = recoveries.at(-1)?.createdAt;
    const lastSuccessAt = [...ordered].reverse().find((attempt) => attempt.correct)?.createdAt;
    const mastery = deriveMasteryStatus(progress[contentId]);
    const recurring = failureSessionCount >= 2 || recentFailures.length >= 3;
    const recentlyRecovered = Boolean(lastRecoveryAt && lastRecoveryAt >= cutoff && (!lastFailureAt || lastRecoveryAt > lastFailureAt));
    const successfulRecallAfterFailure = Boolean(lastSuccessAt && lastFailureAt && lastSuccessAt > lastFailureAt);
    const successesAfterLastFailure = lastFailureAt
      ? ordered.filter((attempt) => attempt.correct && attempt.createdAt > lastFailureAt).length
      : 0;
    const stabilized = mastery === "mastered" || successesAfterLastFailure >= 2;
    let priority = recentFailures.length * ERROR_PRIORITY_WEIGHTS.recentFailure;
    const reasons: string[] = [];
    if (!last.correct) { priority += ERROR_PRIORITY_WEIGHTS.latestAttemptWrong; reasons.push("latest attempt was incorrect"); }
    if (recurring) { priority += ERROR_PRIORITY_WEIGHTS.repeatedFailureSession; reasons.push("failure repeated across attempts or sessions"); }
    if (unknown.length) { priority += Math.min(unknown.length, 2) * ERROR_PRIORITY_WEIGHTS.unknown; reasons.push("used I don’t know"); }
    if (failedRecoveries.length) { priority += Math.min(failedRecoveries.length, 2) * ERROR_PRIORITY_WEIGHTS.failedRecovery; reasons.push("recovery attempt failed"); }
    if (lastSuccessAt && lastFailureAt && lastSuccessAt > lastFailureAt) { priority -= ERROR_PRIORITY_WEIGHTS.laterSuccessReduction; reasons.push("later successful recall reduced urgency"); }
    if (recentlyRecovered) { priority -= ERROR_PRIORITY_WEIGHTS.recoveredReduction; reasons.push("recently recovered"); }
    if (mastery === "mastered") { priority -= ERROR_PRIORITY_WEIGHTS.masteredReduction; reasons.push("content is currently mastered"); }
    byContent[contentId] = {
      contentId,
      totalFailures: failures.length,
      recentFailures: recentFailures.length,
      failureSessionCount,
      unknownCount: unknown.length,
      firstAttemptIncorrectCount: firstAttemptIncorrect.length,
      secondAttemptIncorrectCount: secondAttemptIncorrect.length,
      correctedAfterHintCount: correctedAfterHint.length,
      correctedAfterExplanationCount: correctedAfterExplanation.length,
      recoveredCount: recoveries.length,
      failedRecoveryCount: failedRecoveries.length,
      lastFailureAt,
      lastRecoveryAt,
      lastSuccessAt,
      recurring,
      recentlyRecovered,
      successfulRecallAfterFailure,
      stabilized,
      priority: Math.max(0, priority),
      reasons,
    };
  }

  const memories = Object.values(byContent);
  return {
    byContent,
    recurring: memories.filter((memory) => memory.recurring && !memory.stabilized).sort((a, b) => b.priority - a.priority),
    recoveredRecently: memories.filter((memory) => memory.recentlyRecovered).sort((a, b) => (b.lastRecoveryAt ?? 0) - (a.lastRecoveryAt ?? 0)),
  };
}
