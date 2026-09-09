"use client";

import Link from "next/link";
import { LearningState } from "@/components/ui/LearningChrome";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock3, RotateCcw } from "lucide-react";
import { clearPracticeResults, getCurrentUser, getPracticeResults, getSmartReviewItems, type PracticeResult, type SmartReviewItem } from "@/lib/storage";

type Filter = "wrong" | "all" | "correct";

function reviewReason(item: SmartReviewItem) {
  if (item.status === "review" && item.wrong > 1) return "Bạn đã bỏ lỡ nội dung này gần đây";
  if (item.status === "review") return "Cần xem lại một lần";
  if (item.attempts >= 2) return "Sắp ghi nhớ chắc hơn";
  return "Đang làm quen";
}

export function ReviewPanel() {
  const [results, setResults] = useState<PracticeResult[]>([]);
  const [reviewItems, setReviewItems] = useState<SmartReviewItem[]>([]);
  const [filter, setFilter] = useState<Filter>("wrong");
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { setSignedIn(Boolean(getCurrentUser())); setResults(getPracticeResults()); setReviewItems(getSmartReviewItems()); setReady(true); });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const filtered = useMemo(() => results.filter((item) => filter === "all" || (filter === "correct" ? item.correct : !item.correct)), [results, filter]);
  const estimatedMinutes = Math.max(1, Math.ceil(Math.min(10, reviewItems.length) / 2));
  function clearAll() { if (!window.confirm("Xóa toàn bộ lịch sử luyện tập trên thiết bị này?")) return; clearPracticeResults(); setResults([]); setReviewItems([]); }

  if (!ready) return <LearningState kind="loading" title="Đang xem lại tiến độ của bạn">Chuẩn bị những nội dung cần chú ý, không thêm bài ngoài phạm vi ôn.</LearningState>;
  if (ready && !signedIn) return <main className="page-wrap review-page learning-v3"><header className="page-heading"><div><p className="eyebrow">Review</p><h1>Nhớ lâu hơn qua những lần ôn ngắn.</h1></div></header><section className="auth-required card-panel"><span>↻</span><div><p className="eyebrow">Lịch sử cá nhân</p><h2>Đăng nhập để lưu và ôn lại nội dung cần nhớ.</h2><p>Chế độ khách không ghi lịch sử học trên thiết bị này.</p><div><Link className="btn-primary" href="/login?next=/review">Đăng nhập</Link><Link className="btn-secondary" href="/practice">Học thử tự do</Link></div></div></section></main>;

  return <main className="page-wrap review-page learning-v3">
    <header className="review-ready card-panel"><span className="review-ready-icon"><RotateCcw size={25} /></span><div><p className="eyebrow">Smart Review</p><h1>{reviewItems.length ? `${reviewItems.length} nội dung cần chú ý` : "Bạn đã ôn xong lúc này"}</h1><p>{reviewItems.length ? "Coach đã chọn sẵn một phiên ôn ngắn từ tiến độ của bạn." : "Bạn đã hoàn thành các mục cần ôn lúc này."}</p>{reviewItems.length > 0 && <span className="review-time"><Clock3 size={15} /> khoảng {estimatedMinutes} phút · từng nội dung một</span>}</div>{reviewItems.length > 0 ? <Link className="btn-primary" href="/review/session">Bắt đầu ôn <ArrowRight size={17} /></Link> : <Link className="btn-secondary" href="/learn">Tiếp tục học <ArrowRight size={17} /></Link>}</header>

    {reviewItems.length > 0 && <section className="review-reasons"><header><p className="eyebrow">Vì sao cần ôn?</p><h2>Ưu tiên cho phiên tiếp theo</h2></header><div>{reviewItems.slice(0, 3).map((item) => <article key={item.contentId}><span>↻</span><div><strong>{reviewReason(item)}</strong><small>{item.contentId.startsWith("vocab-") ? "Vocabulary" : "Sentence"}</small></div></article>)}</div><p className="review-count-note">Phiên sắp tới dùng tối đa 10 trong {reviewItems.length} nội dung Smart Review đang chờ.</p></section>}

    <details className="review-history"><summary>Xem lịch sử luyện tập <span>{results.length} hoạt động</span></summary><header><div><p className="eyebrow">Lịch sử của bạn</p><h2>Chi tiết hoạt động</h2></div>{results.length > 0 && <button className="text-button" onClick={clearAll}>Xóa lịch sử</button>}</header><div className="review-toolbar"><div>{(["wrong", "all", "correct"] as Filter[]).map((value) => <button className={filter === value ? "is-active" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)} key={value}>{value === "wrong" ? "Cần xem lại" : value === "correct" ? "Đã nhớ" : "Tất cả"}</button>)}</div><span>{filtered.length} kết quả</span></div>{filtered.length ? <div className="review-list">{filtered.map((item) => <article className={`review-card ${item.correct ? "is-correct" : "is-wrong"}`} key={item.id}><span className="result-mark">{item.correct ? "✓" : "!"}</span><div><small>{item.skill} · {item.topic}</small><h3>{item.prompt}</h3><p>{item.correct ? "Bạn đã trả lời đúng." : "Nội dung này cần thêm một lần luyện."}</p>{!item.correct && <details><summary>Xem câu trả lời</summary><p>Bạn trả lời: <b>{item.userAnswer || "(bỏ trống)"}</b></p><p>Đáp án: <strong>{item.correctAnswer}</strong></p></details>}</div><time>{new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(item.createdAt)}</time></article>)}</div> : <div className="empty-state card-panel"><span>↻</span><h2>{filter === "wrong" ? "Chưa có lỗi cần xem lại" : "Chưa có hoạt động ở đây"}</h2><p>Tiếp tục một bài học ngắn. Khi cần, EVOLVE sẽ giúp bạn ôn lại.</p></div>}</details>
  </main>;
}
