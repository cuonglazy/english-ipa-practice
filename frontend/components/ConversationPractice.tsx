"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, MessageCircle, Send, Sparkles } from "lucide-react";
import { getAiCapabilities } from "@/lib/learning/aiClient";
import type { ConversationScenarioId, ConversationTurn } from "@/lib/learning/aiContracts";
import { aiLearningProviders } from "@/lib/learning/providers";
import { getProfile } from "@/lib/storage";
import type { CefrLevel } from "@/lib/roadmap";

interface Scenario {
  id: ConversationScenarioId;
  title: string;
  description: string;
  goal: string;
  role: string;
  targetPhrases: string[];
  opening: string;
  minLevel: "A1" | "A2";
}

const scenarios: Scenario[] = [
  { id: "introduce-yourself", title: "Introduce yourself", description: "Làm quen với một người bạn mới.", goal: "Nói tên, quê quán và sở thích.", role: "A friendly new classmate", targetPhrases: ["My name is…", "I'm from…", "I like…"], opening: "Hi! I'm Alex. What's your name?", minLevel: "A1" },
  { id: "order-coffee", title: "Order coffee", description: "Gọi đồ uống tại một quán cà phê.", goal: "Gọi món và trả lời câu hỏi đơn giản.", role: "A helpful café server", targetPhrases: ["I'd like…", "Can I have…?", "please"], opening: "Hi! What would you like today?", minLevel: "A1" },
  { id: "family", title: "Talk about family", description: "Kể ngắn về gia đình của bạn.", goal: "Giới thiệu người thân và mối quan hệ.", role: "A curious classmate", targetPhrases: ["I have…", "This is my…", "He/She likes…"], opening: "Tell me about your family. Who do you live with?", minLevel: "A1" },
  { id: "daily-routine", title: "Daily routine", description: "Nói về một ngày thường của bạn.", goal: "Dùng hiện tại đơn và mốc thời gian.", role: "An English practice partner", targetPhrases: ["I usually…", "at seven o'clock", "then I…"], opening: "What do you usually do in the morning?", minLevel: "A1" },
  { id: "directions", title: "Ask for directions", description: "Hỏi đường đến một địa điểm.", goal: "Hỏi và xác nhận chỉ đường.", role: "A local person", targetPhrases: ["How do I get to…?", "Is it far?", "Thank you"], opening: "Hello! Can I help you find somewhere?", minLevel: "A2" },
  { id: "appointment", title: "Make an appointment", description: "Đặt một lịch hẹn đơn giản.", goal: "Hỏi thời gian trống và xác nhận lịch.", role: "A receptionist", targetPhrases: ["I'd like to make an appointment.", "Are you free…?", "That works for me."], opening: "Good morning. How can I help you?", minLevel: "A2" },
  { id: "weekend-plans", title: "Weekend plans", description: "Trao đổi kế hoạch cuối tuần.", goal: "Nói về dự định và mời bạn cùng tham gia.", role: "A friend", targetPhrases: ["I'm going to…", "Would you like to…?", "Sounds good."], opening: "What are you going to do this weekend?", minLevel: "A2" },
];

interface ConversationCorrection { original: string; improved: string; }
interface ConversationResult { id: string; completedAt: number; scenarioId: ConversationScenarioId; level: CefrLevel; turns: number; practiced: string[]; corrections: ConversationCorrection[]; }

function saveResult(result: ConversationResult) {
  const key = "evolve.aiConversationHistory.v1";
  try {
    const existing = JSON.parse(localStorage.getItem(key) ?? "[]") as ConversationResult[];
    localStorage.setItem(key, JSON.stringify([result, ...existing.filter((item) => item.id !== result.id)].slice(0, 20)));
  } catch { localStorage.setItem(key, JSON.stringify([result])); }
}

export function ConversationPractice() {
  const [level, setLevel] = useState<CefrLevel>("A1");
  const [available, setAvailable] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState<ConversationScenarioId>("introduce-yourself");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [corrections, setCorrections] = useState<ConversationCorrection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [complete, setComplete] = useState(false);
  const requestInFlight = useRef(false);
  const selected = useMemo(() => scenarios.find((item) => item.id === selectedId) ?? scenarios[0], [selectedId]);
  const learnerTurns = turns.filter((turn) => turn.role === "learner").length;

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { if (active) setLevel(getProfile().currentLevel); });
    void getAiCapabilities().then((result) => { if (active) setAvailable(result.capabilities.conversation); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  function start() {
    setTurns([{ role: "coach", text: selected.opening }]);
    setStartedAt(Date.now()); setFeedback(""); setCorrections([]); setError(""); setComplete(false);
  }

  function completeConversation(turnCount: number, sessionCorrections: ConversationCorrection[]) {
    if (!startedAt) return;
    const uniqueCorrections = sessionCorrections.filter((item, index, all) => all.findIndex((candidate) => candidate.original === item.original && candidate.improved === item.improved) === index).slice(0, 3);
    const result: ConversationResult = { id: `conversation:${selected.id}:${startedAt}`, completedAt: Date.now(), scenarioId: selected.id, level, turns: turnCount, practiced: selected.targetPhrases, corrections: uniqueCorrections };
    saveResult(result);
    setComplete(true);
  }

  function finish() {
    if (requestInFlight.current) return;
    completeConversation(learnerTurns, corrections);
  }

  async function send() {
    const message = input.trim();
    if (!message || requestInFlight.current || learnerTurns >= 8) return;
    requestInFlight.current = true;
    const nextTurns: ConversationTurn[] = [...turns, { role: "learner", text: message }];
    setTurns(nextTurns); setInput(""); setLoading(true); setError(""); setFeedback("");
    try {
      const result = await aiLearningProviders.conversation.turn({ operation: "conversation", level, language: "vi", scenarioId: selected.id, scenario: selected.description, learnerGoal: selected.goal, targetPhrases: selected.targetPhrases, turns: nextTurns.slice(-8), learnerMessage: message });
      setTurns([...nextTurns, { role: "coach", text: result.reply }]);
      setFeedback(result.feedback ?? "");
      const nextCorrections = result.improvedPhrase && result.improvedPhrase.trim() !== message
        ? [...corrections, { original: message, improved: result.improvedPhrase }]
        : corrections;
      if (nextCorrections !== corrections) setCorrections(nextCorrections);
      if (result.shouldEnd || learnerTurns + 1 >= 8) completeConversation(learnerTurns + 1, nextCorrections);
    } catch { setError("Coach chưa thể trả lời lúc này. Nội dung bạn đã viết vẫn được giữ; hãy thử lại sau."); }
    finally { requestInFlight.current = false; setLoading(false); }
  }

  if (available === null) return <main className="page-wrap conversation-page"><div className="loading-state"><span /><p>Đang kiểm tra Conversation…</p></div></main>;
  if (!available) return <main className="page-wrap conversation-page"><section className="conversation-unavailable card-panel"><MessageCircle size={34} /><p className="eyebrow">Speaking · Conversation</p><h1>Conversation AI chưa được bật</h1><p>Bạn vẫn có thể luyện nói theo mẫu. Khi quản trị viên cấu hình AI, các tình huống hội thoại sẽ xuất hiện tại đây.</p><div><Link className="btn-primary" href="/practice?target=skill&skill=speaking">Luyện nói theo mẫu</Link><Link className="btn-secondary" href="/learn">Quay lại Learn</Link></div></section></main>;

  if (complete) return <main className="page-wrap conversation-page"><section className="conversation-result card-panel"><span className="coach-orb"><Check size={28} /></span><p className="eyebrow">Conversation complete ✨</p><h1>Bạn đã hoàn thành {selected.title}</h1><p>Bạn đã thực hành {learnerTurns} lượt để đạt mục tiêu: {selected.goal}</p><h2>Bạn đã luyện</h2><ul>{selected.targetPhrases.map((phrase) => <li key={phrase}>{phrase}</li>)}</ul><h2>Điểm cần nhớ</h2>{corrections.length > 0 ? <ul className="conversation-corrections">{corrections.slice(0, 3).map((item) => <li key={`${item.original}:${item.improved}`}><span>{item.original}</span><strong>→ {item.improved}</strong></li>)}</ul> : <p className="conversation-no-correction">Không có câu nào bắt buộc phải sửa. Hãy tiếp tục dùng các mẫu câu phía trên.</p>}<div><button className="btn-primary" onClick={start}>Luyện lại</button><Link className="btn-secondary" href="/learn">Xong</Link></div><small>Kết quả hội thoại AI được lưu riêng và không tự thay đổi Mastery.</small></section></main>;

  if (turns.length > 0) return <main className="page-wrap conversation-page"><header className="conversation-header"><button onClick={() => setTurns([])} aria-label="Chọn tình huống khác"><ArrowLeft size={18} /></button><div><p className="eyebrow">{selected.title} · {level}</p><h1>{selected.goal}</h1></div><button className="btn-secondary" onClick={finish}>Kết thúc</button></header><section className="conversation-chat card-panel"><div className="conversation-turns" aria-live="polite">{turns.map((turn, index) => <article className={turn.role} key={`${turn.role}-${index}`}><small>{turn.role === "coach" ? "Coach" : "Bạn"}</small><p>{turn.text}</p></article>)}{loading && <article className="coach is-loading"><small>Coach</small><p>Đang trả lời…</p></article>}</div>{feedback && <p className="conversation-feedback"><Sparkles size={15} />{feedback}</p>}{error && <p className="conversation-error">{error}</p>}<footer><textarea value={input} maxLength={500} rows={2} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder="Viết câu trả lời bằng tiếng Anh…" /><div><small>{input.length}/500 · lượt {learnerTurns}/8</small><button className="btn-primary" disabled={!input.trim() || loading} onClick={() => void send()}><Send size={16} /> Gửi</button></div></footer></section></main>;

  const visibleScenarios = scenarios.filter((scenario) => level === "A1" ? scenario.minLevel === "A1" : true);
  return <main className="page-wrap conversation-page"><header className="conversation-intro"><p className="eyebrow">Speaking · Conversation</p><h1>Luyện hội thoại theo tình huống</h1><p>Chọn một mục tiêu ngắn. Coach chỉ dùng ngữ cảnh của tình huống và tối đa 8 lượt trả lời.</p></header><section className="scenario-grid">{visibleScenarios.map((scenario) => <button className={selectedId === scenario.id ? "is-selected" : ""} key={scenario.id} onClick={() => setSelectedId(scenario.id)}><MessageCircle size={20} /><span><strong>{scenario.title}</strong><small>{scenario.description}</small></span>{selectedId === scenario.id && <Check size={17} />}</button>)}</section><section className="scenario-brief card-panel"><div><p className="eyebrow">Mục tiêu · {level}</p><h2>{selected.title}</h2><p>{selected.goal}</p><small>Coach đóng vai: {selected.role}</small></div><div><strong>Câu gợi ý</strong>{selected.targetPhrases.map((phrase) => <span key={phrase}>{phrase}</span>)}</div><button className="btn-primary" onClick={start}>Bắt đầu hội thoại <ArrowRight size={17} /></button></section></main>;
}
