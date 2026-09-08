export interface MasteryProgressInput {
    attempts: number
    correct: number
    lastSeenAt: number
    lastCorrectAt?: number
}

export type MasteryStatus = 'learning' | 'review' | 'mastered'

export function deriveMasteryStatus(
    progress?: MasteryProgressInput
): MasteryStatus {
    if (!progress || progress.attempts <= 0) return 'learning'

    const accuracy = progress.correct / progress.attempts
    const lastAttemptWasCorrect = Boolean(
        progress.lastCorrectAt && progress.lastCorrectAt === progress.lastSeenAt
    )

    if (
        progress.attempts >= 3 &&
        accuracy >= 0.8 &&
        lastAttemptWasCorrect
    ) {
        return 'mastered'
    }

    return lastAttemptWasCorrect ? 'learning' : 'review'
}
