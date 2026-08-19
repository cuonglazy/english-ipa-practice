import type { SkillId } from "./catalog";
import type { CefrLevel, LearningGoalId } from "./roadmap";

export interface PracticeResult {
  id: string;
  skill: SkillId;
  topic: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  correct: boolean;
  points: number;
  createdAt: number;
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
}
export interface QuizDraft {
  id: string;
  code: string;
  title: string;
  className: string;
  skill: SkillId;
  topic: string;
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

export function getPracticeResults() {
  const key = accountKey(RESULT_PREFIX);
  return key ? readJson<PracticeResult[]>(key, []) : [];
}

export function addPracticeResult(result: PracticeResult) {
  const key = accountKey(RESULT_PREFIX);
  if (!key) return false;
  writeJson(key, [result, ...getPracticeResults()].slice(0, 500));
  return true;
}

export function clearPracticeResults() {
  const key = accountKey(RESULT_PREFIX);
  if (!key) return false;
  writeJson<PracticeResult[]>(key, []);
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
