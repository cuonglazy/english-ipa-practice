import type { SkillId } from "./catalog";
import type { CefrLevel, LearningGoalId } from "./roadmap";
import { deriveMasteryStatus, type MasteryStatus as ContentMasteryStatus } from "./learning/mastery";
import type { PracticeScope } from "./learning/contract";
import type { DailyLessonPlan } from "./learning/dailyLesson";
import { appendLearningSessionHistory, createEmptyLearningHistoryStore } from "./learning/learningHistory";
import type { ReviewSessionState } from "./learning/reviewSession";

export type AttemptSupport = "hint" | "explanation" | "unknown";

export interface PracticeResult {
  id: string;
  contentId?: string;
  skill: SkillId;
  topic: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  correct: boolean;
  points: number;
  createdAt: number;
  lessonId?: string;
  lessonSessionId?: string;
  activityId?: string;
  attemptNumber?: number;
  supportUsed?: AttemptSupport[];
  errorSignal?: "incorrect" | "unknown" | "failed-recovery";
  recoveryOf?: string;
  recovered?: boolean;
}

export type QuizQuestionType = "input" | "multiple-choice";
export interface QuizQuestion {
  id: string;
  prompt: string;
  answer: string;
  ipa?: string;
  meaning?: string;
  topic?: string;
  choices?: string[];
  sourceItemId?: string;
}
export interface QuizDraft {
  id: string;
  code: string;
  title: string;
  className: string;
  skill: SkillId;
  topic: string;
  level?: CefrLevel;
  timeLimit: number;
  questions: QuizQuestion[];
  questionType: QuizQuestionType;
  passwordHash?: string;
  status: "draft" | "published";
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}
export interface UserProfile { displayName: string; dailyGoal: number; dialect: "en-US" | "en-GB"; soundEnabled: boolean; currentLevel: CefrLevel; learningGoal: LearningGoalId; }
export interface UserAccount { id: string; name: string; email: string; password: string; role: "learner" | "teacher"; level: CefrLevel; learningGoal: LearningGoalId; }
export type PublicUser = Omit<UserAccount, "password">;
export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  nickname: string;
  identityType: "guest" | "account";
  score: number;
  correct: number;
  wrong: number;
  total: number;
  durationSeconds: number;
  createdAt: number;
  answers: QuizAnswerReview[];
}

export interface QuizAnswerReview {
  questionId: string;
  prompt: string;
  answer: string;
  correctAnswer: string;
  correct: boolean;
  sourceItemId?: string;
  topic?: string;
}

export interface ContentProgress {
  contentId: string;
  attempts: number;
  correct: number;
  wrong: number;
  lastSeenAt: number;
  lastCorrectAt?: number;
  latestCorrect: boolean;
}

export interface SmartReviewItem extends ContentProgress {
  status: ContentMasteryStatus;
  accuracy: number;
}

export interface LearningAnalytics {
  learned: number;
  mastered: number;
  learning: number;
  needsReview: number;
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number;
  masteryRate: number;
}

export interface DailyLessonOutcome {
  activityId: string;
  correct: boolean;
  attempts: number;
  recovered: boolean;
  /** False for an introduction card: completed, but not treated as proof of recall. */
  assessed?: boolean;
  /** The answer/explanation was revealed before this content returned for recovery. */
  revealed?: boolean;
}

export interface DailyLessonRecovery {
  id: string;
  sourceActivityId: string;
  contentId: string;
  status: "pending" | "recovered" | "unresolved";
}

export interface DailyLessonSummary {
  correctActivities: number;
  totalActivities: number;
  durationSeconds: number;
  strengthenedContentIds: string[];
  recoveredContentIds: string[];
  topicLabels: string[];
}

export interface DailyLessonSession {
  schemaVersion?: 2;
  sessionId?: string;
  lessonId: string;
  date: string;
  activityIndex: number;
  outcomes: Record<string, DailyLessonOutcome>;
  activityOrder: string[];
  recoveries: Record<string, DailyLessonRecovery>;
  startedAt: number;
  completedAt?: number;
  summary?: DailyLessonSummary;
  planSnapshot?: DailyLessonPlan;
}

export interface LearningSessionHistory {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  lessonId: string;
  date: string;
  completedAt: number;
  durationSeconds: number;
  theme: string;
  topicIds: string[];
  learnerState: string;
  activityCount: number;
  uniqueContentCount: number;
  contentIds: string[];
  newContentIds: string[];
  reviewContentIds: string[];
  weakContentIds: string[];
  mistakeContentIds: string[];
  recoveredContentIds: string[];
  failedRecoveryContentIds: string[];
  strengthenedContentIds: string[];
  activityKinds: string[];
  correctActivities: number;
}

export interface LearningHistoryArchive {
  sessionCount: number;
  durationSeconds: number;
  activityCount: number;
  recoveredCount: number;
  failedRecoveryCount: number;
  learningDays: string[];
  topicCounts: Record<string, number>;
  sessionIds: string[];
}

export interface LearningHistoryStore {
  schemaVersion: 1;
  recent: LearningSessionHistory[];
  archive: LearningHistoryArchive;
}

export interface QuizParticipant {
  id: string;
  nickname: string;
  identityType: "guest" | "account";
  status: "waiting" | "playing" | "finished";
  currentQuestion: number;
  currentAnswer: string;
  lastAnswerCorrect?: boolean;
  correct: number;
  wrong: number;
  score: number;
  total?: number;
  joinedAt: number;
  finishedAt?: number;
}

export interface QuizRoom {
  id: string;
  quizId: string;
  code: string;
  hostId: string;
  status: "lobby" | "active" | "finished";
  startedAt?: number;
  endsAt?: number;
  createdAt: number;
  participants: QuizParticipant[];
}

const USER_KEY = "evolve.users.v2";
const SESSION_KEY = "evolve.session.v2";
const GUEST_KEY = "evolve.guestNickname.v2";
const RESULT_PREFIX = "evolve.practiceResults.v2";
const QUIZ_KEY = "evolve.quizDrafts.v2";
const ATTEMPT_KEY = "evolve.quizAttempts.v2";
const ROOM_KEY = "evolve.quizRooms.v2";
const PROFILE_PREFIX = "evolve.profile.v2";
const CONTENT_PROGRESS_PREFIX = "evolve.contentProgress.v2";
const DAILY_LESSON_PREFIX = "evolve.dailyLesson.v1";
const LEARNING_HISTORY_PREFIX = "evolve.learningHistory.v1";
const PRACTICE_SCOPE_KEY = "evolve.practiceScope.v1";
const REVIEW_SESSION_PREFIX = "evolve.reviewSession.v1";

const defaultProfile: UserProfile = { displayName: "Người học", dailyGoal: 15, dialect: "en-US", soundEnabled: true, currentLevel: "A1", learningGoal: "foundation" };
const demoAccounts: UserAccount[] = [
  { id: "demo-learner", name: "Quốc Cường", email: "student@evolve.local", password: "demo123", role: "learner", level: "A2", learningGoal: "conversation" },
  { id: "demo-teacher", name: "Cô Linh", email: "teacher@evolve.local", password: "demo123", role: "teacher", level: "B2", learningGoal: "career" },
];

export const sampleQuiz: QuizDraft = {
  id: "sample-daily-english",
  code: "EV-DEMO",
  title: "Daily English Challenge",
  className: "EVOLVE Community",
  skill: "reading",
  topic: "daily-life",
  timeLimit: 5,
  questionType: "multiple-choice",
  status: "published",
  ownerId: "evolve",
  createdAt: 1750000000000,
  updatedAt: 1750000000000,
  questions: [
    { id: "sample-1", prompt: "I usually take the bus to work.", answer: "Tôi thường đi xe buýt đến chỗ làm.", meaning: "Thói quen di chuyển hằng ngày", choices: ["Tôi thường đi xe buýt đến chỗ làm.", "Tôi đang chờ tàu về nhà.", "Tôi đi bộ đến trường mỗi sáng.", "Tôi làm việc trên xe buýt."] },
    { id: "sample-2", prompt: "Could you tell me where the station is?", answer: "Bạn có thể cho tôi biết nhà ga ở đâu không?", meaning: "Hỏi đường một cách lịch sự", choices: ["Bạn có thể cho tôi biết nhà ga ở đâu không?", "Bạn có muốn đợi ở nhà ga không?", "Chuyến tàu đã rời ga chưa?", "Tôi không tìm thấy vé tàu."] },
    { id: "sample-3", prompt: "I need to reschedule our meeting.", answer: "Tôi cần đổi lịch cuộc họp của chúng ta.", meaning: "Thay đổi lịch hẹn", choices: ["Tôi cần đổi lịch cuộc họp của chúng ta.", "Tôi đã hủy tất cả các cuộc họp.", "Cuộc họp bắt đầu đúng giờ.", "Chúng ta không cần gặp nhau."] },
    { id: "sample-4", prompt: "What would you like to order?", answer: "Bạn muốn gọi món gì?", meaning: "Giao tiếp tại nhà hàng", choices: ["Bạn muốn gọi món gì?", "Bạn đã đặt bàn chưa?", "Món ăn có ngon không?", "Hóa đơn của bạn ở đâu?"] },
    { id: "sample-5", prompt: "Let's keep in touch.", answer: "Chúng ta hãy giữ liên lạc nhé.", meaning: "Kết thúc một cuộc gặp", choices: ["Chúng ta hãy giữ liên lạc nhé.", "Hãy giữ im lặng nhé.", "Chúng ta nên gặp ngay bây giờ.", "Đừng gọi cho tôi nữa."] },
  ],
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const value = window.localStorage.getItem(key); return value ? (JSON.parse(value) as T) : fallback; } catch { return fallback; }
}

function writeJson<T>(key: string, value: T) {
  if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify(value));
}

function publicUser(user: UserAccount): PublicUser {
  const { password: _password, ...safeUser } = user;
  void _password;
  return safeUser;
}

function ensureUsers() {
  const existing = readJson<UserAccount[]>(USER_KEY, []);
  const needsRoadmapMigration = existing.some((item) => !item.level || !item.learningGoal);
  const accounts = existing.map((item) => ({ ...item, level: item.level ?? "A1", learningGoal: item.learningGoal ?? "foundation" }));
  demoAccounts.forEach((demo) => { if (!accounts.some((item) => item.email === demo.email)) accounts.push(demo); });
  if (accounts.length !== existing.length || needsRoadmapMigration) writeJson(USER_KEY, accounts);
  return accounts;
}

export function getCurrentUser(): PublicUser | null {
  if (typeof window === "undefined") return null;
  const userId = window.localStorage.getItem(SESSION_KEY);
  const account = ensureUsers().find((item) => item.id === userId);
  return account ? publicUser(account) : null;
}

export function login(email: string, password: string) {
  const account = ensureUsers().find((item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password);
  if (!account) return { ok: false as const, message: "Email hoặc mật khẩu chưa đúng." };
  window.localStorage.setItem(SESSION_KEY, account.id);
  return { ok: true as const, user: publicUser(account) };
}

export function register(name: string, email: string, password: string, role: UserAccount["role"], level: CefrLevel, learningGoal: LearningGoalId) {
  const accounts = ensureUsers();
  const normalizedEmail = email.trim().toLowerCase();
  if (accounts.some((item) => item.email.toLowerCase() === normalizedEmail)) return { ok: false as const, message: "Email này đã được sử dụng." };
  const account: UserAccount = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, name: name.trim(), email: normalizedEmail, password, role, level, learningGoal };
  writeJson(USER_KEY, [...accounts, account]);
  window.localStorage.setItem(SESSION_KEY, account.id);
  saveProfile({ ...defaultProfile, displayName: account.name, currentLevel: level, learningGoal });
  return { ok: true as const, user: publicUser(account) };
}

export function logout() {
  if (typeof window !== "undefined") window.localStorage.removeItem(SESSION_KEY);
}

export function getGuestNickname() {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(GUEST_KEY) ?? "";
}

export function setGuestNickname(nickname: string) {
  if (typeof window !== "undefined") window.sessionStorage.setItem(GUEST_KEY, nickname.trim());
}

export function getIdentity() {
  const user = getCurrentUser();
  if (user) return { nickname: user.name, type: "account" as const };
  const nickname = getGuestNickname();
  return nickname ? { nickname, type: "guest" as const } : null;
}

function accountKey(prefix: string) {
  const user = getCurrentUser();
  return user ? `${prefix}:${user.id}` : null;
}

function dailyLessonKey(date: string) {
  const user = getCurrentUser();
  // Daily sessions are date-scoped: an unfinished older plan remains untouched
  // and is never silently merged with today's planner output.
  return `${DAILY_LESSON_PREFIX}:${user?.id ?? "guest"}:${date}`;
}

function learningHistoryKey() {
  const user = getCurrentUser();
  return `${LEARNING_HISTORY_PREFIX}:${user?.id ?? "guest"}`;
}

function reviewSessionKey() {
  const user = getCurrentUser();
  return `${REVIEW_SESSION_PREFIX}:${user?.id ?? "guest"}`;
}

export function getPracticeScope(): PracticeScope | null {
  return readJson<PracticeScope | null>(PRACTICE_SCOPE_KEY, null);
}

export function savePracticeScope(scope: PracticeScope) {
  writeJson(PRACTICE_SCOPE_KEY, scope);
  return scope;
}

export function getDailyLessonSession(date: string) {
  const stored = readJson<DailyLessonSession | null>(dailyLessonKey(date), null);
  if (!stored) return null;
  return {
    ...stored,
    outcomes: stored.outcomes ?? {},
    activityOrder: stored.activityOrder ?? [],
    recoveries: stored.recoveries ?? {},
  };
}

export function getMostRecentStaleDailyLessonSession(today: string) {
  if (typeof window === "undefined") return null;
  const user = getCurrentUser();
  const keyPrefix = `${DAILY_LESSON_PREFIX}:${user?.id ?? "guest"}:`;
  const candidates: DailyLessonSession[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith(keyPrefix) || key === dailyLessonKey(today)) continue;
    const stored = readJson<DailyLessonSession | null>(key, null);
    if (!stored || stored.completedAt || stored.date >= today || !stored.planSnapshot) continue;
    candidates.push({
      ...stored,
      outcomes: stored.outcomes ?? {},
      activityOrder: stored.activityOrder ?? stored.planSnapshot.activities.map((activity) => activity.id),
      recoveries: stored.recoveries ?? {},
    });
  }
  return candidates.sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}

export function saveDailyLessonSession(session: DailyLessonSession) {
  writeJson(dailyLessonKey(session.date), session);
  return session;
}

export function getReviewSession() {
  return readJson<ReviewSessionState | null>(reviewSessionKey(), null);
}

export function saveReviewSession(session: ReviewSessionState) {
  writeJson(reviewSessionKey(), session);
  return session;
}

export function clearReviewSession() {
  if (typeof window !== "undefined") window.localStorage.removeItem(reviewSessionKey());
}

export function getLearningHistory() {
  const stored = readJson<LearningHistoryStore | null>(learningHistoryKey(), null);
  if (!stored || stored.schemaVersion !== 1) return createEmptyLearningHistoryStore();
  return {
    schemaVersion: 1 as const,
    recent: Array.isArray(stored.recent) ? stored.recent : [],
    archive: { ...createEmptyLearningHistoryStore().archive, ...(stored.archive ?? {}) },
  };
}

export function saveLearningSessionHistory(record: LearningSessionHistory) {
  const result = appendLearningSessionHistory(getLearningHistory(), record);
  if (!result.inserted) return false;
  writeJson<LearningHistoryStore>(learningHistoryKey(), result.history);
  return result.inserted;
}

export function getContentMasteryStatus(progress?: ContentProgress): ContentMasteryStatus {
  return deriveMasteryStatus(progress);
}

function applyResultToProgress(
  progress: Record<string, ContentProgress>,
  result: PracticeResult,
) {
  if (!result.contentId) return progress;
  const current = progress[result.contentId];
  return {
    ...progress,
    [result.contentId]: {
      contentId: result.contentId,
      attempts: (current?.attempts ?? 0) + 1,
      correct: (current?.correct ?? 0) + (result.correct ? 1 : 0),
      wrong: (current?.wrong ?? 0) + (result.correct ? 0 : 1),
      lastSeenAt: result.createdAt,
      lastCorrectAt: result.correct ? result.createdAt : current?.lastCorrectAt,
      latestCorrect: result.correct,
    },
  };
}

function buildProgress(results: PracticeResult[]) {
  return [...results]
    .sort((a, b) => a.createdAt - b.createdAt)
    .reduce<Record<string, ContentProgress>>(applyResultToProgress, {});
}

export function getContentProgress() {
  const key = accountKey(CONTENT_PROGRESS_PREFIX);
  if (!key) return {};
  const stored = readJson<Record<string, ContentProgress>>(key, {});
  if (Object.keys(stored).length > 0) return stored;
  const migrated = buildProgress(getPracticeResults());
  if (Object.keys(migrated).length > 0) writeJson(key, migrated);
  return migrated;
}

export function getSmartReviewItems(contentIds?: string[]) {
  const allowed = contentIds ? new Set(contentIds) : null;
  return Object.values(getContentProgress())
    .filter((item) => !allowed || allowed.has(item.contentId))
    .map((item): SmartReviewItem => ({
      ...item,
      status: getContentMasteryStatus(item),
      accuracy: item.attempts ? Math.round((item.correct / item.attempts) * 100) : 0,
    }))
    .filter((item) => item.status !== "mastered")
    .sort((a, b) => {
      const priority = (value: SmartReviewItem) => value.status === "review" ? 0 : 1;
      return priority(a) - priority(b) || a.accuracy - b.accuracy || a.lastSeenAt - b.lastSeenAt;
    });
}

export function getLearningAnalytics(): LearningAnalytics {
  const items = Object.values(getContentProgress());
  const statuses = items.map((item) => getContentMasteryStatus(item));
  const attempts = items.reduce((sum, item) => sum + item.attempts, 0);
  const correct = items.reduce((sum, item) => sum + item.correct, 0);
  const mastered = statuses.filter((status) => status === "mastered").length;
  const learning = statuses.filter((status) => status === "learning").length;
  const needsReview = statuses.filter((status) => status === "review").length;
  return {
    learned: items.length,
    mastered,
    learning,
    needsReview,
    attempts,
    correct,
    wrong: attempts - correct,
    accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
    masteryRate: items.length ? Math.round((mastered / items.length) * 100) : 0,
  };
}

export function getPracticeResults() {
  const key = accountKey(RESULT_PREFIX);
  return key ? readJson<PracticeResult[]>(key, []) : [];
}

export function addPracticeResult(result: PracticeResult) {
  const key = accountKey(RESULT_PREFIX);
  if (!key) return false;
  const results = getPracticeResults();
  if (results.some((item) => item.id === result.id)) return false;
  writeJson(key, [result, ...results].slice(0, 500));
  if (result.contentId) {
    const progressKey = accountKey(CONTENT_PROGRESS_PREFIX);
    if (progressKey) writeJson(progressKey, applyResultToProgress(getContentProgress(), result));
  }
  return true;
}

export function clearPracticeResults() {
  const key = accountKey(RESULT_PREFIX);
  if (!key) return false;
  writeJson<PracticeResult[]>(key, []);
  const progressKey = accountKey(CONTENT_PROGRESS_PREFIX);
  if (progressKey) writeJson<Record<string, ContentProgress>>(progressKey, {});
  return true;
}

export function getQuizDrafts() {
  const user = getCurrentUser();
  if (!user) return [];
  return readJson<QuizDraft[]>(QUIZ_KEY, []).filter((item) => item.ownerId === user.id);
}

export function getPublishedQuizzes() {
  return [sampleQuiz, ...readJson<QuizDraft[]>(QUIZ_KEY, []).filter((item) => item.status === "published")];
}

export function getQuizByCode(code: string) {
  const normalized = code.trim().toLocaleUpperCase("en");
  return getPublishedQuizzes().find((item) => item.code.toLocaleUpperCase("en") === normalized) ?? null;
}

export function createQuizCode() {
  const used = new Set(getPublishedQuizzes().map((item) => item.code));
  let code = "";
  do { code = `EV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`; } while (used.has(code));
  return code;
}

export async function hashRoomPassword(password: string) {
  const clean = password.trim();
  if (!clean) return "";
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(clean));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function getQuizById(id: string) {
  if (id === sampleQuiz.id) return sampleQuiz;
  return readJson<QuizDraft[]>(QUIZ_KEY, []).find((item) => item.id === id) ?? null;
}

export function saveQuizDraft(draft: QuizDraft) {
  const allDrafts = readJson<QuizDraft[]>(QUIZ_KEY, []);
  const next = [draft, ...allDrafts.filter((item) => item.id !== draft.id)];
  writeJson(QUIZ_KEY, next);
  return getQuizDrafts();
}

export function deleteQuizDraft(id: string) {
  writeJson(QUIZ_KEY, readJson<QuizDraft[]>(QUIZ_KEY, []).filter((item) => item.id !== id));
  writeJson(ROOM_KEY, getQuizRooms().filter((item) => item.quizId !== id));
  return getQuizDrafts();
}

export function publishQuiz(id: string) {
  const quiz = getQuizById(id);
  if (!quiz || quiz.id === sampleQuiz.id) return null;
  const published: QuizDraft = { ...quiz, status: "published", updatedAt: Date.now() };
  saveQuizDraft(published);
  ensureQuizRoom(published);
  return published;
}

function sampleRoom(): QuizRoom {
  const stored = getQuizRooms().find((item) => item.quizId === sampleQuiz.id);
  if (stored) return stored;
  const now = Date.now();
  return { id: "room-sample-daily-english", quizId: sampleQuiz.id, code: sampleQuiz.code, hostId: sampleQuiz.ownerId, status: "active", startedAt: now, endsAt: now + sampleQuiz.timeLimit * 60_000, createdAt: now, participants: [] };
}

export function getQuizRooms() { return readJson<QuizRoom[]>(ROOM_KEY, []); }

export function getQuizRoom(roomId: string) {
  return getQuizRooms().find((item) => item.id === roomId) ?? (roomId === "room-sample-daily-english" ? sampleRoom() : null);
}

export function getQuizRoomByCode(code: string) {
  const normalized = code.trim().toLocaleUpperCase("en");
  return getQuizRooms().find((item) => item.code.toLocaleUpperCase("en") === normalized) ?? (normalized === sampleQuiz.code ? sampleRoom() : null);
}

export function getOpenQuizRooms() {
  const rooms = getQuizRooms().filter((room) => room.status !== "finished" && Boolean(getQuizById(room.quizId)));
  return [sampleRoom(), ...rooms.filter((room) => room.code !== sampleQuiz.code)];
}

export function ensureQuizRoom(quiz: QuizDraft) {
  const rooms = getQuizRooms();
  const existing = rooms.find((item) => item.quizId === quiz.id);
  if (existing) return existing;
  const room: QuizRoom = { id: `room-${quiz.id}`, quizId: quiz.id, code: quiz.code, hostId: quiz.ownerId, status: "lobby", createdAt: Date.now(), participants: [] };
  writeJson(ROOM_KEY, [room, ...rooms]);
  return room;
}

function saveQuizRoom(room: QuizRoom) {
  writeJson(ROOM_KEY, [room, ...getQuizRooms().filter((item) => item.id !== room.id)]);
  return room;
}

export function startQuizRoom(roomId: string) {
  const room = getQuizRoom(roomId);
  const quiz = room ? getQuizById(room.quizId) : null;
  if (!room || !quiz) return null;
  const startedAt = Date.now();
  return saveQuizRoom({ ...room, status: "active", startedAt, endsAt: startedAt + quiz.timeLimit * 60_000, participants: room.participants.map((item) => ({ ...item, status: "playing" })) });
}

export function finishQuizRoom(roomId: string) {
  const room = getQuizRoom(roomId);
  return room ? saveQuizRoom({ ...room, status: "finished" }) : null;
}

export function joinQuizRoom(roomId: string, nickname: string, identityType: QuizParticipant["identityType"]) {
  const room = getQuizRoom(roomId);
  if (!room || room.status === "finished") return null;
  const normalizedName = nickname.trim().toLocaleLowerCase("vi");
  const existing = room.participants.find((item) => item.nickname.toLocaleLowerCase("vi") === normalizedName);
  if (existing) return existing;
  const participant: QuizParticipant = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, nickname: nickname.trim(), identityType, status: room.status === "active" ? "playing" : "waiting", currentQuestion: 0, currentAnswer: "", correct: 0, wrong: 0, score: 0, joinedAt: Date.now() };
  saveQuizRoom({ ...room, participants: [...room.participants, participant] });
  return participant;
}

export function updateQuizParticipant(roomId: string, participantId: string, patch: Partial<QuizParticipant>) {
  const room = getQuizRoom(roomId);
  if (!room) return null;
  return saveQuizRoom({ ...room, participants: room.participants.map((item) => item.id === participantId ? { ...item, ...patch } : item) });
}

export function encodeQuiz(quiz: QuizDraft) {
  const bytes = new TextEncoder().encode(JSON.stringify(quiz));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return window.btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function decodeQuiz(payload: string): QuizDraft | null {
  try {
    const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
    const binary = window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as QuizDraft;
  } catch { return null; }
}

function seededAttempts(): QuizAttempt[] {
  const now = Date.now();
  return [
    { id: "seed-1", quizId: sampleQuiz.id, quizTitle: sampleQuiz.title, nickname: "Minh Anh", identityType: "account", score: 1000, correct: 5, wrong: 0, total: 5, durationSeconds: 76, createdAt: now - 7200000, answers: [] },
    { id: "seed-2", quizId: sampleQuiz.id, quizTitle: sampleQuiz.title, nickname: "Hoàng Nam", identityType: "account", score: 920, correct: 5, wrong: 0, total: 5, durationSeconds: 104, createdAt: now - 4200000, answers: [] },
    { id: "seed-3", quizId: sampleQuiz.id, quizTitle: sampleQuiz.title, nickname: "Mochi", identityType: "guest", score: 760, correct: 4, wrong: 1, total: 5, durationSeconds: 89, createdAt: now - 2100000, answers: [] },
  ];
}

export function getQuizAttempts() {
  const attempts = readJson<QuizAttempt[]>(ATTEMPT_KEY, []);
  if (attempts.length) return attempts;
  const seeded = seededAttempts();
  writeJson(ATTEMPT_KEY, seeded);
  return seeded;
}

export function saveQuizAttempt(attempt: QuizAttempt) {
  writeJson(ATTEMPT_KEY, [attempt, ...getQuizAttempts()].slice(0, 1000));
  return attempt;
}

export function saveQuizPracticeProgress(quiz: QuizDraft, attempt: QuizAttempt) {
  attempt.answers.forEach((review, index) => {
    const question = quiz.questions[index];
    addPracticeResult({
      id: `${attempt.id}:question:${index + 1}`,
      contentId: review.sourceItemId ?? question?.sourceItemId,
      skill: quiz.skill,
      topic: review.topic ?? question?.topic ?? quiz.topic,
      prompt: review.prompt,
      userAnswer: review.answer,
      correctAnswer: review.correctAnswer,
      correct: review.correct,
      points: review.correct ? 100 : 0,
      createdAt: attempt.createdAt,
    });
  });
}

export function getLeaderboard(quizId?: string) {
  const filtered = quizId ? getQuizAttempts().filter((item) => item.quizId === quizId) : getQuizAttempts();
  const bestByName = new Map<string, QuizAttempt>();
  filtered.forEach((attempt) => {
    const key = attempt.nickname.trim().toLocaleLowerCase("vi");
    const current = bestByName.get(key);
    if (!current || attempt.score > current.score || (attempt.score === current.score && attempt.durationSeconds < current.durationSeconds)) bestByName.set(key, attempt);
  });
  return [...bestByName.values()].sort((a, b) => b.score - a.score || a.durationSeconds - b.durationSeconds || b.createdAt - a.createdAt);
}

export function getProfile() {
  const user = getCurrentUser();
  if (!user) return { ...defaultProfile, displayName: "Khách học" };
  return { ...defaultProfile, displayName: user.name, currentLevel: user.level, learningGoal: user.learningGoal, ...readJson<Partial<UserProfile>>(`${PROFILE_PREFIX}:${user.id}`, {}) };
}

export function saveProfile(profile: UserProfile) {
  const key = accountKey(PROFILE_PREFIX);
  if (!key) return false;
  writeJson(key, profile);
  return true;
}

export function calculateStats(results = getPracticeResults()) {
  const correct = results.filter((item) => item.correct).length;
  const total = results.length;
  const xp = results.reduce((sum, item) => sum + item.points, 0);
  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const activeDays = new Set(results.map((item) => new Date(item.createdAt).toISOString().slice(0, 10))).size;
  const bySkill = (["vocabulary", "listening", "speaking", "reading", "writing"] as SkillId[]).map((skill) => {
    const skillResults = results.filter((item) => item.skill === skill);
    const skillCorrect = skillResults.filter((item) => item.correct).length;
    return { skill, total: skillResults.length, accuracy: skillResults.length ? Math.round((skillCorrect / skillResults.length) * 100) : 0 };
  });
  return { total, correct, xp, accuracy, activeDays, bySkill };
}

export function calculateCurrentStreak(results = getPracticeResults()) {
  const days = new Set(results.map((item) => new Date(item.createdAt).toISOString().slice(0, 10)));
  if (days.size === 0) return 0;
  const cursor = new Date();
  const today = cursor.toISOString().slice(0, 10);
  if (!days.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(cursor.toISOString().slice(0, 10))) return 0;
  }
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
