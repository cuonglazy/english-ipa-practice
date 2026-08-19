"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCurrentUser, login, register, type UserAccount } from "@/lib/storage";
import { cefrLevels, getRoadmapLevel, learningGoals, type CefrLevel, type LearningGoalId } from "@/lib/roadmap";

function safeNextPath() {
  const value = new URLSearchParams(window.location.search).get("next");
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function AuthPanel({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserAccount["role"]>("learner");
  const [level, setLevel] = useState<CefrLevel>("A1");
  const [learningGoal, setLearningGoal] = useState<LearningGoalId>("foundation");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (getCurrentUser()) router.replace(safeNextPath());
  }, [router]);

  function completeLogin(targetEmail: string, targetPassword: string) {
    const result = login(targetEmail, targetPassword);
    if (!result.ok) { setMessage(result.message); return; }
    router.push(safeNextPath());
    router.refresh();
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    if (mode === "login") { completeLogin(email, password); return; }
    if (name.trim().length < 2) { setMessage("Tên hiển thị cần ít nhất 2 ký tự."); return; }
    if (!email.includes("@")) { setMessage("Hãy nhập một địa chỉ email hợp lệ."); return; }
    if (password.length < 6) { setMessage("Mật khẩu cần ít nhất 6 ký tự."); return; }
    const result = register(name, email, password, role, level, learningGoal);
    if (!result.ok) { setMessage(result.message); return; }
    router.push(safeNextPath());
    router.refresh();
  }

  const loginMode = mode === "login";
  return <div className="page-wrap auth-page">
    <section className="auth-layout">
      <div className="auth-story">
        <span className="status-pill"><span className="live-dot" /> Học thật, dùng được</span>
        <h1>{loginMode ? "Tiếp tục lộ trình của bạn." : "Tạo không gian học riêng."}</h1>
        <p>Đăng nhập để lưu lịch sử bốn kỹ năng, theo dõi tiến độ và quản lý quiz. Bạn vẫn có thể học ở chế độ khách bất cứ lúc nào.</p>
        <div className="auth-benefits"><span><b>01</b><p><strong>Tiến độ riêng</strong><small>Lưu câu sai, XP và mục tiêu mỗi ngày.</small></p></span><span><b>02</b><p><strong>Quiz hoàn chỉnh</strong><small>Tạo đề, chia sẻ, làm bài và xem xếp hạng.</small></p></span><span><b>03</b><p><strong>Sự nỗ lực của bạn</strong><small>chắc chắn sẽ được đáp đền</small></p></span></div>
      </div>
      <form className="auth-card card-panel" onSubmit={submit}>
        <p className="eyebrow">{loginMode ? "Welcome back" : "Start your journey"}</p>
        <h2>{loginMode ? "Đăng nhập EVOLVE" : "Tạo tài khoản"}</h2>
        <p>{loginMode ? "Dùng tài khoản demo hoặc tài khoản đã tạo trên thiết bị này." : "Bản frontend hiện lưu tài khoản cục bộ để kiểm thử luồng."}</p>
        {!loginMode && <label>Tên hiển thị<input className="input-field" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Ví dụ: Minh Anh" /></label>}
        <label>Email<input className="input-field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
        <label>Mật khẩu<input className="input-field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={loginMode ? "current-password" : "new-password"} placeholder="Tối thiểu 6 ký tự" /></label>
        {!loginMode && <div className="auth-learning-fields"><label>Vai trò<select className="input-field" value={role} onChange={(event) => setRole(event.target.value as UserAccount["role"])}><option value="learner">Học viên</option><option value="teacher">Giáo viên · có thể tạo quiz</option></select></label><label>Trình độ hiện tại<select className="input-field" value={level} onChange={(event) => setLevel(event.target.value as CefrLevel)}>{cefrLevels.map((item) => <option value={item} key={item}>{item} · {getRoadmapLevel(item).title}</option>)}</select></label><label className="wide">Mục tiêu học<select className="input-field" value={learningGoal} onChange={(event) => setLearningGoal(event.target.value as LearningGoalId)}>{learningGoals.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label><p className="auth-roadmap-help">Chưa chắc trình độ? <Link href="/roadmap">Xem tư vấn lộ trình A1–C2</Link></p></div>}
        {message && <div className="feedback error" role="alert">{message}</div>}
        <button className="btn-primary auth-submit" type="submit">{loginMode ? "Đăng nhập →" : "Tạo tài khoản →"}</button>
        {loginMode && <div className="demo-login"><span>Tài khoản demo</span><button type="button" onClick={() => completeLogin("student@evolve.local", "demo123")}><b>Học viên</b><small>student@evolve.local</small></button><button type="button" onClick={() => completeLogin("teacher@evolve.local", "demo123")}><b>Giáo viên</b><small>teacher@evolve.local</small></button><small>Mật khẩu chung: <b>demo123</b></small></div>}
        <footer><span>{loginMode ? "Chưa có tài khoản?" : "Đã có tài khoản?"} <Link href={loginMode ? "/register" : "/login"}>{loginMode ? "Đăng ký" : "Đăng nhập"}</Link></span><Link href="/">Tiếp tục với tư cách khách</Link></footer>
      </form>
    </section>
  </div>;
}
