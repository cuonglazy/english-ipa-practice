"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Copy, Eye, KeyRound, Lock, Play, Radio, Search, Trophy, Users } from "lucide-react";
import { isSentenceItem, loadCatalog, shuffle, skillDefinitions, topicsForSkill, type LearningItem, type SkillId } from "@/lib/catalog";
import { createQuizCode, deleteQuizDraft, getCurrentUser, getQuizDrafts, hashRoomPassword, publishQuiz, saveQuizDraft, type PublicUser, type QuizDraft, type QuizParticipant, type QuizQuestion, type QuizQuestionType, type QuizRoom } from "@/lib/storage";
import { createSharedRoom, deleteSharedRoom, finishSharedRoom, getSharedRoomByCode, listSharedOpenRooms, startSharedRoom, subscribeSharedRoom, type SharedQuizRoom } from "@/lib/firebaseQuizRooms";

type TaggedItem = { item: LearningItem; topic: string };

function promptFor(item: LearningItem, skill: SkillId) {
  if (skill === "vocabulary") return item.meaning;
  if (skill === "reading" && isSentenceItem(item)) return item.sentence;
  if (skill === "writing") return item.meaning;
  return isSentenceItem(item) ? item.sentence : item.word;
}

function answerFor(item: LearningItem, skill: SkillId) {
  if (skill === "vocabulary") return isSentenceItem(item) ? item.sentence : item.word;
  if (skill === "reading") return item.meaning;
  return isSentenceItem(item) ? item.sentence : item.word;
}

function RoomJoin({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function join() {
    try { const shared = await getSharedRoomByCode(code); if (!shared || shared.room.status === "finished") { setError("Phòng không tồn tại hoặc đã kết thúc. Hãy kiểm tra lại mã."); return; } router.push(`/quiz/play?code=${encodeURIComponent(shared.room.code)}`); }
    catch { setError("Không kết nối được Firebase. Hãy kiểm tra mạng và Firestore Rules."); }
  }
  return <div className={`room-code-entry ${compact ? "is-compact" : ""}`}><label htmlFor={compact ? "room-code-compact" : "room-code"}><Search aria-hidden="true" size={18} /> Nhập mã phòng</label><div><input id={compact ? "room-code-compact" : "room-code"} className="input-field" value={code} onChange={(event) => { setCode(event.target.value.toLocaleUpperCase("en")); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") join(); }} placeholder="Ví dụ: EV-AB123" maxLength={12} /><button className="btn-primary" onClick={join}>Vào phòng <ArrowRight size={17} /></button></div>{error && <p className="room-entry-error">{error}</p>}</div>;
}

export function QuizStudio() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState("");
  const [className, setClassName] = useState("");
  const [skill, setSkill] = useState<SkillId>("listening");
  const [topic, setTopic] = useState("daily-life");
  const [questionType, setQuestionType] = useState<QuizQuestionType>("multiple-choice");
  const [questionCount, setQuestionCount] = useState(10);
  const [timeLimit, setTimeLimit] = useState(8);
  const [password, setPassword] = useState("");
  const [drafts, setDrafts] = useState<QuizDraft[]>([]);
  const [preview, setPreview] = useState<QuizDraft | null>(null);
  const [hostRoom, setHostRoom] = useState<QuizRoom | null>(null);
  const [openRooms, setOpenRooms] = useState<SharedQuizRoom[]>([]);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const topics = useMemo(() => topicsForSkill(skill), [skill]);
  const hostRoomCode = hostRoom?.code;

  const refreshRooms = useCallback(async () => { try { setOpenRooms(await listSharedOpenRooms()); } catch (error) { setMessage(error instanceof Error ? error.message : "Chưa đọc được phòng từ Firebase. Kiểm tra kết nối và Firestore Rules."); } }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { const currentUser = getCurrentUser(); setUser(currentUser); setDrafts(currentUser ? getQuizDrafts() : []); void refreshRooms(); setReady(true); });
    return () => window.cancelAnimationFrame(frame);
  }, [refreshRooms]);

  useEffect(() => { const timer = window.setInterval(() => void refreshRooms(), 30000); return () => window.clearInterval(timer); }, [refreshRooms]);
  useEffect(() => { if (!hostRoomCode) return; return subscribeSharedRoom(hostRoomCode, (shared) => { if (shared) setHostRoom(shared.room); }, () => setMessage("Mất kết nối realtime với phòng quiz.")); }, [hostRoomCode]);

  function chooseSkill(nextSkill: SkillId) { setSkill(nextSkill); setTopic(topicsForSkill(nextSkill)[0].value); }

  async function buildQuestions(): Promise<QuizQuestion[]> {
    const selectedTopics = topic === "random" ? topics : topics.filter((item) => item.value === topic);
    const pools = await Promise.all(selectedTopics.map(async (selectedTopic) => ({ topic: selectedTopic.value, items: shuffle(await loadCatalog(skill, selectedTopic.value)) })));
    const allItems: TaggedItem[] = pools.flatMap((pool) => pool.items.map((item) => ({ item, topic: pool.topic })));
    const picked: TaggedItem[] = [];
    const offsets = new Map<string, number>();
    for (let index = 0; index < questionCount; index += 1) { const pool = pools[index % pools.length]; const offset = offsets.get(pool.topic) ?? 0; picked.push({ item: pool.items[offset % pool.items.length], topic: pool.topic }); offsets.set(pool.topic, offset + 1); }
    return picked.map(({ item, topic: itemTopic }, index) => { const answer = answerFor(item, skill); const distractors = shuffle(allItems.map(({ item: candidate }) => answerFor(candidate, skill)).filter((candidate) => candidate !== answer)).slice(0, 3); return { id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`, prompt: promptFor(item, skill), answer, ipa: item.ipa, meaning: item.meaning, topic: itemTopic, sourceItemId: item.id, choices: questionType === "multiple-choice" ? shuffle([answer, ...distractors]) : undefined }; });
  }

  async function createDraft() {
    if (!user) return;
    if (!title.trim() || !className.trim()) { setMessage("Hãy tự nhập đầy đủ tên quiz và tên lớp."); return; }
    setCreating(true); setMessage("");
    try {
      const now = Date.now();
      const draft: QuizDraft = { id: `${now}-${Math.random().toString(36).slice(2, 9)}`, code: createQuizCode(), title: title.trim(), className: className.trim(), skill, topic, questionType, passwordHash: await hashRoomPassword(password), timeLimit, questions: await buildQuestions(), status: "draft", ownerId: user.id, createdAt: now, updatedAt: now };
      setDrafts(saveQuizDraft(draft)); setPreview(draft); setHostRoom(null); setMessage("Đã tạo bản nháp. Kiểm tra đề rồi mở phòng chờ cho học viên.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không tạo được quiz."); }
    finally { setCreating(false); }
  }

  async function removeDraft(id: string) { if (!window.confirm("Xóa quiz và phòng liên quan?")) return; const target = drafts.find((item) => item.id === id); try { if (target) await deleteSharedRoom(target.code); setDrafts(deleteQuizDraft(id)); if (preview?.id === id) { setPreview(null); setHostRoom(null); } setMessage("Đã xóa quiz và dữ liệu phòng liên quan."); } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể xóa phòng quiz."); } }
  async function openLobby(draft: QuizDraft) { const published = draft.status === "published" ? draft : publishQuiz(draft.id); if (!published) return; try { const shared = await createSharedRoom(published); setPreview(published); setHostRoom(shared.room); setDrafts(getQuizDrafts()); await refreshRooms(); setMessage(`Phòng ${shared.room.code} đã mở trên Firebase. Thiết bị khác có thể nhập mã để tham gia.`); } catch { setMessage("Không tạo được phòng Firebase. Kiểm tra mạng và Firestore Rules."); } }
  async function beginRoom() { if (!hostRoom) return; try { const shared = await startSharedRoom(hostRoom.code); setHostRoom(shared.room); setMessage("Quiz đã bắt đầu đồng thời trên mọi thiết bị."); } catch { setMessage("Không thể bắt đầu phòng trên Firebase."); } }
  async function endRoom() { if (!hostRoom || !window.confirm("Kết thúc phòng quiz này?")) return; try { const shared = await finishSharedRoom(hostRoom.code); setHostRoom(shared.room); setMessage("Phòng đã kết thúc. Bảng xếp hạng vẫn được giữ lại."); } catch { setMessage("Không thể kết thúc phòng trên Firebase."); } }
  async function copyRoomLink(draft: QuizDraft) { const published = draft.status === "published" ? draft : publishQuiz(draft.id); if (!published) return; try { let shared = await getSharedRoomByCode(published.code); if (!shared) shared = await createSharedRoom(published); if (draft.status === "draft") { setPreview(published); setHostRoom(shared.room); setDrafts(getQuizDrafts()); await refreshRooms(); } const url = `${window.location.origin}/quiz/play?code=${encodeURIComponent(published.code)}`; try { await navigator.clipboard.writeText(url); setMessage(`Đã mở phòng ${published.code} trên Firebase và sao chép link.`); } catch { window.prompt("Sao chép liên kết này:", url); } } catch { setMessage("Không mở được phòng Firebase để sao chép link."); } }
  async function selectDraft(draft: QuizDraft) { setPreview(draft); if (draft.status !== "published") { setHostRoom(null); return; } try { const shared = await getSharedRoomByCode(draft.code) ?? await createSharedRoom(draft); setHostRoom(shared.room); } catch { setMessage("Không tải được phòng đã xuất bản từ Firebase."); } }
  const leaderboard = hostRoom ? [...hostRoom.participants].filter((item) => item.status === "finished").sort((a, b) => b.score - a.score || b.correct - a.correct || a.joinedAt - b.joinedAt) : [];

  if (!ready) return <div className="page-wrap narrow-page"><div className="loading-state"><span /><p>Đang mở Quiz Studio...</p></div></div>;
  if (!user) return <div className="page-wrap quiz-page"><header className="page-heading"><div><p className="eyebrow">Quiz Studio</p><h1>Vào phòng nhanh, không bắt buộc tạo tài khoản.</h1><p>Nhập đúng mã phòng trước. Nếu phòng tồn tại, EVOLVE mới yêu cầu mật khẩu và biệt danh.</p></div></header><section className="guest-quiz-entry card-panel"><RoomJoin /><div className="guest-quiz-actions"><div><Lock aria-hidden="true" /><h2>Muốn tự tạo và quản lý quiz?</h2><p>Đăng nhập để mở phòng, theo dõi người chơi và xem bảng xếp hạng.</p></div><Link className="btn-primary" href="/login?next=/quiz">Đăng nhập</Link><Link className="btn-secondary" href="/quiz/play?code=EV-DEMO">Làm quiz mẫu</Link></div></section><ActiveRooms rooms={openRooms} onOpen={(code) => router.push(`/quiz/play?code=${encodeURIComponent(code)}`)} /></div>;

  return <div className="page-wrap quiz-page"><header className="page-heading"><div><p className="eyebrow">Live Quiz Studio</p><h1>Học tiếng anh không khó</h1><p>Nếu không khó thử là biết liền.</p></div><RoomJoin compact /></header>
    <section className="quiz-layout"><div className="quiz-builder card-panel"><div className="step-heading"><span>1</span><div><h2>Thiết lập phòng quiz</h2><p>Tên quiz và lớp để trống để chính bạn nhập.</p></div></div><div className="form-grid">
      <label className="wide">Tên quiz<input className="input-field" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: English Challenge tuần 3" /></label>
      <label>Lớp học<input className="input-field" value={className} onChange={(event) => setClassName(event.target.value)} placeholder="Ví dụ: 10A1" /></label>
      <label>Kỹ năng<select className="input-field" value={skill} onChange={(event) => chooseSkill(event.target.value as SkillId)}>{skillDefinitions.map((item) => <option value={item.id} key={item.id}>{item.shortLabel} · {item.label}</option>)}</select></label>
      <label>Chủ đề<select className="input-field" value={topic} onChange={(event) => setTopic(event.target.value)}><option value="random">Random · trộn mọi chủ đề</option>{topics.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
      <label>Kiểu trả lời<select className="input-field" value={questionType} onChange={(event) => setQuestionType(event.target.value as QuizQuestionType)}><option value="multiple-choice">Trắc nghiệm A/B/C/D</option><option value="input">Tự nhập đáp án</option></select></label>
      <label>Số câu<select className="input-field" value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))}>{[5, 10, 15, 20, 25].map((count) => <option value={count} key={count}>{count} câu</option>)}</select></label>
      <label>Thời gian<select className="input-field" value={timeLimit} onChange={(event) => setTimeLimit(Number(event.target.value))}>{[5, 8, 10, 15, 20].map((minutes) => <option value={minutes} key={minutes}>{minutes} phút</option>)}</select></label>
      <label className="wide">Mật khẩu phòng · không bắt buộc<div className="password-field"><KeyRound aria-hidden="true" size={18} /><input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Để trống nếu ai có mã cũng được vào" /></div></label>
    </div><div className="builder-footer"><p>{message || "Random sẽ phân phối câu hỏi qua tất cả chủ đề của kỹ năng đã chọn."}</p><button className="btn-primary" onClick={createDraft} disabled={creating}>{creating ? "Đang tạo đề..." : "Tạo bản nháp"} <ArrowRight size={17} /></button></div></div>
      <aside className="quiz-summary card-panel"><p className="eyebrow">Bản xem trước</p>{preview ? <><div className="preview-status"><span className="quiz-code">{preview.code}</span><i className={preview.status}>{preview.status === "published" ? "Phòng đã mở" : "Bản nháp"}</i></div><h2>{preview.title}</h2><p>{preview.className} · {preview.questions.length} câu · {preview.timeLimit} phút · {preview.questionType === "multiple-choice" ? "A/B/C/D" : "Tự nhập"}</p><div className="preview-list">{preview.questions.slice(0, 4).map((question, index) => <div key={question.id}><span>{String(index + 1).padStart(2, "0")}</span><p><strong>{preview.skill === "listening" ? "Audio prompt" : question.prompt}</strong><small>{question.topic} · Đáp án: {question.answer}</small></p></div>)}</div><div className="preview-actions">{preview.status === "draft" && <button className="btn-primary" onClick={() => openLobby(preview)}><Radio size={17} /> Mở phòng chờ</button>}<button className="btn-secondary" onClick={() => copyRoomLink(preview)}><Copy size={16} /> Sao chép link</button></div></> : <div className="empty-preview"><Eye aria-hidden="true" size={34} /><h2>Chưa chọn quiz</h2><p>Tạo đề mới hoặc mở một quiz trong thư viện bên dưới.</p></div>}</aside></section>
    {preview?.status === "published" && hostRoom && <HostMonitor quiz={preview} room={hostRoom} leaderboard={leaderboard} onStart={beginRoom} onFinish={endRoom} />}
    <section className="section-block"><div className="section-heading"><div><p className="eyebrow">Thư viện của tôi</p><h2>Quiz đã lưu</h2></div><p>{drafts.length} bộ quiz trên thiết bị</p></div>{drafts.length ? <div className="draft-grid">{drafts.map((draft) => <article className="draft-card" key={draft.id}><div><span>{draft.code} · {draft.status === "published" ? "Đang có phòng" : "Bản nháp"}</span><button onClick={() => removeDraft(draft.id)} aria-label={`Xóa ${draft.title}`}>×</button></div><h3>{draft.title}</h3><p>{draft.className}</p><footer><small>{draft.questions.length} câu · {draft.questionType === "multiple-choice" ? "A/B/C/D" : "Tự nhập"}</small><button onClick={() => selectDraft(draft)}>Quản lý →</button></footer></article>)}</div> : <div className="empty-row">Chưa có quiz nào. Hãy nhập thông tin để tạo bộ đầu tiên.</div>}</section>
    <ActiveRooms rooms={openRooms} onOpen={(code) => router.push(`/quiz/play?code=${encodeURIComponent(code)}`)} />
  </div>;
}

function ActiveRooms({ rooms, onOpen }: { rooms: SharedQuizRoom[]; onOpen: (code: string) => void }) {
  return <section className="section-block"><div className="section-heading"><div><p className="eyebrow">Discover rooms</p><h2>Quiz đang hoạt động trên Firebase</h2></div><p>{rooms.length} phòng mở</p></div><div className="active-room-grid">{rooms.map(({ room, quiz }) => <article className="active-room-card card-panel" key={room.id}><span className={`room-status ${room.status}`}>{room.status === "lobby" ? "Đang chờ" : "Đang thi"}</span><h3>{quiz.title}</h3><p>{quiz.className}</p><div><span><Radio size={16} /> {quiz.questions.length} câu</span><span>{quiz.passwordHash ? <><Lock size={15} /> Có mật khẩu</> : "Phòng mở"}</span></div><button className="btn-secondary" onClick={() => onOpen(room.code)}>Nhập mã {room.code}</button></article>)}</div></section>;
}

function HostMonitor({ quiz, room, leaderboard, onStart, onFinish }: { quiz: QuizDraft; room: QuizRoom; leaderboard: QuizParticipant[]; onStart: () => void; onFinish: () => void }) {
  return <section className="host-monitor card-panel"><header><div><p className="eyebrow">Host control · {room.code}</p><h2>{room.status === "lobby" ? "Phòng chờ" : room.status === "active" ? "Đang diễn ra" : "Đã kết thúc"}</h2><p>{room.participants.length} người đã tham gia · {room.participants.filter((item) => item.status === "finished").length} đã nộp bài</p></div><div>{room.status === "lobby" && <button className="btn-primary" onClick={onStart} disabled={!room.participants.length}><Play size={17} /> Bắt đầu đồng thời</button>}{room.status === "active" && <button className="btn-secondary" onClick={onFinish}>Kết thúc phòng</button>}<Link className="btn-secondary" href={`/leaderboard?quiz=${encodeURIComponent(quiz.id)}`}><Trophy size={17} /> Xếp hạng</Link></div></header><div className="host-participant-table"><div className="host-table-head"><span>Học viên</span><span>Đang ở câu</span><span>Câu trả lời hiện tại</span><span>Đúng / Sai</span><span>Điểm</span></div>{room.participants.length ? room.participants.map((participant) => <div key={participant.id}><strong>{participant.nickname}<small>{participant.status === "waiting" ? "Đang chờ" : participant.status === "finished" ? "Đã nộp" : "Đang làm"}</small></strong><span>{Math.min(participant.currentQuestion + 1, quiz.questions.length)}/{quiz.questions.length}</span><span className="live-answer">{participant.currentAnswer || "—"}{participant.lastAnswerCorrect !== undefined && <i className={participant.lastAnswerCorrect ? "correct" : "wrong"}>{participant.lastAnswerCorrect ? "Đúng" : "Sai"}</i>}</span><span>{participant.correct} / {participant.wrong}</span><b>{participant.score}</b></div>) : <div className="host-empty"><Users size={26} /><span>Chưa có người chơi. Chia sẻ mã <strong>{room.code}</strong>.</span></div>}</div>{leaderboard.length > 0 && <footer><strong>Dẫn đầu: {leaderboard[0].nickname}</strong><span>{leaderboard[0].correct}/{leaderboard[0].total} đúng · {leaderboard[0].score} điểm</span></footer>}</section>;
}
