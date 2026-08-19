"use client";

import { useEffect, useMemo, useState } from "react";
import { clearPracticeResults, getCurrentUser, getPracticeResults, type PracticeResult } from "@/lib/storage";
type Filter = "wrong" | "all" | "correct";

export function ReviewPanel() {
  const [results, setResults] = useState<PracticeResult[]>([]);
  const [filter, setFilter] = useState<Filter>("wrong");
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { setSignedIn(Boolean(getCurrentUser())); setResults(getPracticeResults()); setReady(true); });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const filtered = useMemo(() => results.filter((item) => filter === "all" || (filter === "correct" ? item.correct : !item.correct)), [results, filter]);
  function clearAll() { if (!window.confirm("Xóa toàn bộ lịch sử luyện tập trên thiết bị này?")) return; clearPracticeResults(); setResults([]); }
  if (ready && !signedIn) return <div className="page-wrap review-page"><header className="page-heading"><div><p className="eyebrow">Smart Review</p><h1>Ôn đúng phần bạn đang yếu.</h1><p>Câu sai chỉ được lưu khi bạn dùng tài khoản học tập.</p></div></header><section className="auth-required card-panel"><span>↻</span><div><p className="eyebrow">Lịch sử cá nhân</p><h2>Đăng nhập để lưu và ôn lại câu sai.</h2><p>Chế độ khách không ghi lịch sử học, đúng theo lựa chọn riêng tư của bạn.</p><div><a className="btn-primary" href="/login?next=/review">Đăng nhập</a><a className="btn-secondary" href="/practice">Tiếp tục học tự do</a></div></div></section></div>;
  return <div className="page-wrap review-page"><header className="page-heading"><div><p className="eyebrow">Smart Review</p><h1>Ôn đúng phần bạn đang yếu.</h1><p>Mỗi câu sai được giữ lại để bạn nhìn thấy lỗi và đáp án đúng thay vì học lại ngẫu nhiên.</p></div>{results.length > 0 && <button className="btn-secondary" onClick={clearAll}>Xóa lịch sử</button>}</header><section className="review-toolbar"><div>{(["wrong", "all", "correct"] as Filter[]).map((value) => <button className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)} key={value}>{value === "wrong" ? "Cần ôn" : value === "correct" ? "Đã đúng" : "Tất cả"}</button>)}</div><span>{filtered.length} kết quả</span></section>{filtered.length ? <div className="review-list">{filtered.map((item) => <article className={`review-card ${item.correct ? "is-correct" : "is-wrong"}`} key={item.id}><span className="result-mark">{item.correct ? "✓" : "!"}</span><div><small>{item.skill} · {item.topic}</small><h3>{item.prompt}</h3><p>Câu trả lời: <b>{item.userAnswer || "(bỏ trống)"}</b></p>{!item.correct && <p>Đáp án đúng: <strong>{item.correctAnswer}</strong></p>}</div><time>{new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(item.createdAt)}</time></article>)}</div> : <div className="empty-state card-panel"><span>↻</span><h2>{results.length ? "Không có kết quả ở bộ lọc này" : "Chưa có câu nào để ôn"}</h2><p>Hoàn thành một phiên học; các câu sai sẽ tự động xuất hiện tại đây.</p><a className="btn-primary" href="/practice">Bắt đầu luyện tập</a></div>}</div>;
}
