import { collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, runTransaction, setDoc, writeBatch, type Unsubscribe } from "firebase/firestore";
import { ensureFirebaseUser, firestore } from "@/lib/firebase";
import { sampleQuiz, type QuizDraft, type QuizParticipant, type QuizRoom } from "@/lib/storage";

export interface SharedQuizRoom { room: QuizRoom; quiz: QuizDraft; hostUid: string; updatedAt: number; }

const roomsCollection = collection(firestore, "quizRooms");
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const normalizedCode = (code: string) => code.trim().toLocaleUpperCase("en");

function roomDocument(code: string) { return doc(roomsCollection, normalizedCode(code)); }
function participantsCollection(code: string) { return collection(roomDocument(code), "participants"); }
function participantDocument(code: string, participantId: string) { return doc(participantsCollection(code), participantId); }
function envelope(snapshot: { data: () => unknown }, participants: QuizParticipant[] = []): SharedQuizRoom {
  const data = snapshot.data() as SharedQuizRoom;
  return clean({ ...data, room: { ...data.room, participants } });
}
async function readParticipants(code: string) {
  const snapshot = await getDocs(participantsCollection(code));
  return snapshot.docs.map((item) => clean(item.data() as QuizParticipant));
}

export async function createSharedRoom(quiz: QuizDraft, initialStatus: QuizRoom["status"] = "lobby") {
  const firebaseUser = await ensureFirebaseUser();
  const now = Date.now();
  const room: QuizRoom = { id: `room-${quiz.id}`, quizId: quiz.id, code: normalizedCode(quiz.code), hostId: quiz.ownerId, status: initialStatus, createdAt: now, participants: [] };
  if (initialStatus === "active") { room.startedAt = now; room.endsAt = now + quiz.timeLimit * 60_000; }
  const data: SharedQuizRoom = { room, quiz: clean(quiz), hostUid: firebaseUser.uid, updatedAt: now };
  await setDoc(roomDocument(room.code), data);
  return data;
}

export async function getSharedRoomByCode(code: string) {
  await ensureFirebaseUser();
  const normalized = normalizedCode(code);
  let snapshot = await getDoc(roomDocument(normalized));
  if (!snapshot.exists() && normalized === sampleQuiz.code) { await createSharedRoom(sampleQuiz, "active"); snapshot = await getDoc(roomDocument(normalized)); }
  return snapshot.exists() ? envelope(snapshot, await readParticipants(normalized)) : null;
}

export async function listSharedOpenRooms() {
  await ensureFirebaseUser();
  const snapshot = await getDocs(query(roomsCollection, orderBy("updatedAt", "desc"), limit(30)));
  return snapshot.docs.map((item) => envelope(item)).filter((item) => item.room.status !== "finished");
}

export async function listSharedRooms() {
  await ensureFirebaseUser();
  const snapshot = await getDocs(query(roomsCollection, orderBy("updatedAt", "desc"), limit(30)));
  return Promise.all(snapshot.docs.map(async (item) => envelope(item, await readParticipants(item.id))));
}

export function subscribeSharedRoom(code: string, onValue: (value: SharedQuizRoom | null) => void, onError?: (error: Error) => void): Unsubscribe {
  let active = true;
  let roomSnapshot: Parameters<typeof envelope>[0] | null = null;
  let participants: QuizParticipant[] = [];
  let unsubscribeRoom: Unsubscribe | undefined;
  let unsubscribeParticipants: Unsubscribe | undefined;
  const emit = () => { if (active && roomSnapshot) onValue(envelope(roomSnapshot, participants)); };
  void ensureFirebaseUser().then(() => {
    if (!active) return;
    unsubscribeRoom = onSnapshot(roomDocument(code), (snapshot) => {
      if (!snapshot.exists()) { roomSnapshot = null; onValue(null); return; }
      roomSnapshot = snapshot; emit();
    }, (error) => onError?.(error));
    unsubscribeParticipants = onSnapshot(participantsCollection(code), (snapshot) => {
      participants = snapshot.docs.map((item) => clean(item.data() as QuizParticipant)); emit();
    }, (error) => onError?.(error));
  }).catch((error: Error) => onError?.(error));
  return () => { active = false; unsubscribeRoom?.(); unsubscribeParticipants?.(); };
}

export async function startSharedRoom(code: string) {
  const firebaseUser = await ensureFirebaseUser();
  const reference = roomDocument(code);
  const data = await runTransaction(firestore, async (transaction) => {
    const snapshot = await transaction.get(reference); if (!snapshot.exists()) throw new Error("Phòng không tồn tại.");
    const data = envelope(snapshot); if (data.hostUid !== firebaseUser.uid) throw new Error("Chỉ chủ phòng mới có thể bắt đầu quiz."); const startedAt = Date.now();
    data.room = { ...data.room, status: "active", startedAt, endsAt: startedAt + data.quiz.timeLimit * 60_000, participants: [] }; data.updatedAt = startedAt;
    transaction.set(reference, clean(data)); return data;
  });
  const players = await getDocs(participantsCollection(code)); const batch = writeBatch(firestore);
  players.docs.forEach((item) => batch.update(item.ref, { status: "playing" })); await batch.commit();
  return { ...data, room: { ...data.room, participants: await readParticipants(code) } };
}

export async function finishSharedRoom(code: string) {
  const firebaseUser = await ensureFirebaseUser();
  const reference = roomDocument(code);
  const data = await runTransaction(firestore, async (transaction) => { const snapshot = await transaction.get(reference); if (!snapshot.exists()) throw new Error("Phòng không tồn tại."); const data = envelope(snapshot); if (data.hostUid !== firebaseUser.uid) throw new Error("Chỉ chủ phòng mới có thể kết thúc quiz."); data.room.status = "finished"; data.updatedAt = Date.now(); transaction.set(reference, clean(data)); return data; });
  return { ...data, room: { ...data.room, participants: await readParticipants(code) } };
}

export async function joinSharedRoom(code: string, nickname: string, identityType: QuizParticipant["identityType"]) {
  const firebaseUser = await ensureFirebaseUser(); const normalized = normalizedCode(code);
  const roomSnapshot = await getDoc(roomDocument(normalized)); if (!roomSnapshot.exists()) throw new Error("Phòng không tồn tại.");
  const data = envelope(roomSnapshot); if (data.room.status === "finished") throw new Error("Phòng đã kết thúc.");
  const reference = participantDocument(normalized, firebaseUser.uid); const existing = await getDoc(reference);
  if (existing.exists()) return clean(existing.data() as QuizParticipant);
  const players = await readParticipants(normalized); const normalizedNickname = nickname.trim().toLocaleLowerCase("vi");
  if (players.some((item) => item.nickname.toLocaleLowerCase("vi") === normalizedNickname)) throw new Error("Biệt danh này đã có người sử dụng trong phòng.");
  const participant: QuizParticipant = { id: firebaseUser.uid, nickname: nickname.trim(), identityType, status: data.room.status === "active" ? "playing" : "waiting", currentQuestion: 0, currentAnswer: "", correct: 0, wrong: 0, score: 0, total: data.quiz.questions.length, joinedAt: Date.now() };
  await setDoc(reference, clean(participant)); return participant;
}

export async function updateSharedParticipant(code: string, participantId: string, patch: Partial<QuizParticipant>) {
  const firebaseUser = await ensureFirebaseUser();
  if (participantId !== firebaseUser.uid) throw new Error("Thiết bị này không sở hữu lượt chơi.");
  const reference = participantDocument(code, participantId);
  return runTransaction(firestore, async (transaction) => {
    const snapshot = await transaction.get(reference); if (!snapshot.exists()) throw new Error("Người chơi không tồn tại.");
    const participant = { ...(snapshot.data() as QuizParticipant), ...clean(patch), id: participantId };
    transaction.set(reference, participant); return participant;
  });
}

export async function leaveSharedRoom(code: string, participantId: string) {
  const firebaseUser = await ensureFirebaseUser();
  if (participantId !== firebaseUser.uid) throw new Error("Thiết bị này không sở hữu lượt tham gia.");
  await deleteDoc(participantDocument(code, participantId));
}

export async function deleteSharedRoom(code: string) {
  const firebaseUser = await ensureFirebaseUser(); const reference = roomDocument(code); const snapshot = await getDoc(reference);
  if (!snapshot.exists()) return; const data = envelope(snapshot); if (data.hostUid !== firebaseUser.uid) throw new Error("Chỉ chủ phòng mới có thể xóa phòng.");
  const players = await getDocs(participantsCollection(code)); const batch = writeBatch(firestore);
  players.docs.forEach((item) => batch.delete(item.ref)); batch.delete(reference); await batch.commit();
}
