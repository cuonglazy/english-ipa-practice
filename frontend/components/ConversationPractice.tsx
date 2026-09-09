"use client";

import Link from "next/link";
import { LearningState, useActivityFocus, useLearningViewport } from "@/components/ui/LearningChrome";
import { SpeechButton } from "@/components/SpeechButton";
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
  } catch {
    try { localStorage.setItem(key, JSON.stringify([result])); } catch { /* Completion remains usable when storage is blocked or full. */ }
  }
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
  const chatLog = useRef<HTMLDivElement>(null);
  const viewportRef = useLearningViewport<HTMLElement>(available === true && turns.length > 0 && !complete);
  const resultFocus = useActivityFocus(complete ? "conversation-result" : undefined);
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const selected = useMemo(() => scenarios.find((item) => item.id === selectedId) ?? scenarios[0], [selectedId]);
  const learnerTurns = turns.filter((turn) => turn.role === "learner").length;

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => { if (active) setLevel(getProfile().currentLevel); });
    void getAiCapabilities().then((result) => { if (active) setAvailable(result.capabilities.conversation); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (chatLog.current) chatLog.current.scrollTop = chatLog.current.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [turns.length, loading]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const history: unknown = JSON.parse(localStorage.getItem("evolve.aiConversationHistory.v1") ?? "[]");
        setHistoryCount(Array.isArray(history) ? history.filter((item) => item && typeof item.completedAt === "number" && scenarios.some((scenario) => scenario.id === item.scenarioId)).length : 0);
      } catch { setHistoryCount(0); }
    });
    return () => cancelAnimationFrame(frame);
  }, [complete]);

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
    } catch {
      setTurns(turns); setInput(message);
      setError("Coach chưa thể trả lời lúc này. Câu của bạn đã được giữ trong ô nhập; bấm Gửi để thử lại sau.");
    }
    finally { requestInFlight.current = false; setLoading(false); }
  }

  if (available === null) return <LearningState kind="loading" title="Đang kiểm tra kết nối hội thoại">Chưa bắt đầu gửi hội thoại cho Coach.</LearningState>;
  if (!available) return <main className="page-wrap conversation-page learning-v3"><section className="conversation-unavailable card-panel"><MessageCircle size={34} /><p className="eyebrow">Speaking · Conversation</p><h1>Hội thoại tạm chưa khả dụng</h1><p>Bạn vẫn có thể luyện nói theo mẫu hoặc thử kết nối lại sau.</p><div><button className="btn-secondary" onClick={() => { setAvailable(null); void getAiCapabilities(true).then((result) => setAvailable(result.capabilities.conversation)); }}>Thử kết nối lại</button><Link className="btn-primary" href="/practice?target=skill&skill=speaking">Luyện nói theo mẫu</Link><Link className="btn-secondary" href="/learn">Quay lại Learn</Link></div></section></main>;

  if (complete) return <main className="page-wrap conversation-page learning-v3"><section ref={resultFocus} tabIndex={-1} aria-label="Kết quả hội thoại" className="conversation-result card-panel"><span className="coach-orb"><Check size={28} /></span><p className="eyebrow">Hội thoại hoàn tất</p><h1>{selected.title}</h1><p>Bạn đã thực hành {learnerTurns} lượt để đạt mục tiêu: {selected.goal}</p><h2>Bạn đã luyện</h2><ul>{selected.targetPhrases.map((phrase) => <li key={phrase}>{phrase}</li>)}</ul>{corrections.length > 0 ? <section aria-label="Góp ý sau hội thoại"><h2>Cách nói tự nhiên hơn</h2><ul className="conversation-corrections">{corrections.slice(0, 3).map((item) => <li key={`${item.original}:${item.improved}`}><small>Bạn đã viết</small><span lang="en">{item.original}</span><small>Gợi ý cách nói</small><strong lang="en">→ {item.improved}</strong></li>)}</ul></section> : <p className="conversation-no-correction">Chưa có góp ý sửa câu trong phiên này. Bạn có thể luyện lại các mẫu câu phía trên.</p>}<div><button className="btn-primary" onClick={start}>Luyện lại</button><Link className="btn-secondary" href="/learn">Xong</Link></div><small>Kết quả hội thoại AI được lưu riêng và không tự thay đổi Mastery.</small></section></main>;

  if (turns.length > 0) return <main ref={viewportRef} className="page-wrap conversation-page learning-v3 is-chat">
    <header className="conversation-header"><button disabled={loading} onClick={() => setTurns([])} aria-label="Chọn tình huống khác"><ArrowLeft size={18} /></button><div><p className="eyebrow">Hội thoại · {level}</p><h1>{selected.title}</h1><p>{selected.goal}</p></div><button className="btn-secondary" disabled={loading} onClick={finish}>Kết thúc</button></header>
    <details className="conversation-phrases"><summary>Câu gợi ý cho tình huống này</summary><div>{selected.targetPhrases.map((phrase) => <span lang="en" key={phrase}>{phrase}</span>)}</div></details>
    <section className="conversation-chat card-panel" aria-label="Hội thoại với EVOLVE Coach">
      <div ref={chatLog} className="conversation-turns" role="log" aria-label="Tin nhắn hội thoại" aria-live="polite" aria-relevant="additions text" tabIndex={0}>
        {turns.map((turn, index) => <article className={turn.role} key={`${turn.role}-${index}`}><small>{turn.role === "coach" ? "EVOLVE Coach" : "Bạn"}</small><p lang="en">{turn.text}</p>{turn.role === "coach" && <SpeechButton className="btn-secondary" text={turn.text} language="en-US" label="Nghe câu mẫu" />}</article>)}
        {loading && <article className="coach is-loading"><small>EVOLVE Coach</small><p>Đang soạn câu trả lời…</p></article>}
      </div>
      {feedback && <p className="conversation-feedback" role="status"><Sparkles size={15} />{feedback}</p>}
      {error && <p className="conversation-error" role="alert">{error} Bạn vẫn có thể xem lại câu gợi ý hoặc kết thúc phiên.</p>}
      <footer className="conversation-composer" data-lookup-ignore="true">
        <label htmlFor="conversation-answer">Câu trả lời của bạn</label>
        <textarea id="conversation-answer" aria-describedby="conversation-input-help" disabled={loading} value={input} maxLength={500} rows={2} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} placeholder="Viết bằng tiếng Anh, một câu ngắn cũng được…" />
        <div><small id="conversation-input-help">{input.length}/500 · lượt {learnerTurns}/8<span>Enter để gửi · Shift + Enter để xuống dòng</span></small><button className="btn-primary" disabled={!input.trim() || loading} onClick={() => void send()}><Send size={16} />{loading ? "Đang gửi…" : "Gửi"}</button></div>
      </footer>
    </section>
  </main>;

  const visibleScenarios = scenarios.filter((scenario) => level === "A1" ? scenario.minLevel === "A1" : true);
  return <main className="page-wrap conversation-page learning-v3"><header className="conversation-intro"><p className="eyebrow">Speaking · Conversation</p><h1>Luyện hội thoại theo tình huống</h1><p>Chọn một mục tiêu ngắn. Coach chỉ dùng ngữ cảnh của tình huống và tối đa 8 lượt trả lời.</p></header><section className="scenario-grid">{visibleScenarios.map((scenario) => <button className={selectedId === scenario.id ? "is-selected" : ""} aria-pressed={selectedId === scenario.id} key={scenario.id} onClick={() => setSelectedId(scenario.id)}><MessageCircle size={20} /><span><strong>{scenario.title}</strong><small>{scenario.description}</small></span>{selectedId === scenario.id && <Check size={17} />}</button>)}</section><section className="scenario-brief card-panel"><div><p className="eyebrow">Mục tiêu · {level}</p><h2>{selected.title}</h2><p>{selected.goal}</p><small>Tình huống: {selected.description}</small></div><div><strong>Câu gợi ý</strong>{selected.targetPhrases.map((phrase) => <span key={phrase}>{phrase}</span>)}</div><button className="btn-primary" onClick={start}>Bắt đầu hội thoại <ArrowRight size={17} /></button></section>{historyCount !== null && <p className="conversation-history-note">{historyCount ? `Bạn đã hoàn thành ${historyCount} hội thoại được lưu trên thiết bị này.` : "Chưa có hội thoại nào được lưu. Bắt đầu một tình huống ngắn ở trên nhé."}</p>}</main>;
}
