"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { portalErrorMessage } from "@/lib/api/errors";
import { usePortalSession } from "./PortalSessionProvider";
import { PortalState } from "./PortalState";

export function PortalLogin() {
  const session = usePortalSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    if (session.status === "AUTHENTICATED") router.replace(session.destination());
  }, [router, session]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setSucceeded(false);
    setMessage("");
    try {
      const destination = await session.signIn({ email, password });
      setSucceeded(true);
      router.replace(destination);
    } catch (error) {
      setMessage(portalErrorMessage(error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (session.status === "BOOTSTRAPPING") return <PortalState kind="loading" />;
  if (session.status === "ERROR") return <PortalState kind="offline" onRetry={() => void session.retry()} />;

  return <main className="portal-login-page">
    <section className="portal-login-intro" aria-label="EVOLVE Center Portal">
      <Link href="/" className="portal-back-link"><ArrowLeft size={17} />Ứng dụng học</Link>
      <div className="portal-login-brand"><Image src="/Evolve-logo.png" width={44} height={44} alt="" unoptimized /><span><strong>EVOLVE</strong><small>Center Portal</small></span></div>
      <div className="portal-login-copy">
        <p className="portal-eyebrow">WORKSPACE FOR EDUCATORS</p>
        <h1>Một nơi rõ ràng để vận hành hành trình học.</h1>
        <p>Không gian bảo mật dành cho giáo viên, quản trị viên và chủ trung tâm EVOLVE.</p>
      </div>
      <p className="portal-login-footnote"><LockKeyhole size={16} />Phiên đăng nhập dùng cookie bảo mật; tiến độ học local vẫn độc lập.</p>
    </section>
    <section className="portal-login-form-wrap">
      <form className="portal-login-form" onSubmit={submit} noValidate>
        <p className="portal-eyebrow">WELCOME BACK</p>
        <h2>Đăng nhập Center Portal</h2>
        <p className="portal-form-support">Sử dụng tài khoản nhân sự đã được thêm vào trung tâm.</p>
        <label htmlFor="portal-email">Email</label>
        <input id="portal-email" name="email" type="email" inputMode="email" autoComplete="username" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting} />
        <label htmlFor="portal-password">Mật khẩu</label>
        <div className="portal-password-field">
          <input id="portal-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} disabled={submitting} />
          <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </div>
        {message && <p className="portal-form-error" role="alert">{message}</p>}
        <button className="portal-button portal-button-primary portal-login-submit" type="submit" disabled={submitting || !email.trim() || !password}>
          {succeeded ? <>Đã đăng nhập<ArrowRight size={18} /></> : submitting ? <><span className="portal-spinner" aria-hidden="true" />Đang đăng nhập…</> : <>Đăng nhập<ArrowRight size={18} /></>}
        </button>
        <p className="portal-form-help">Bạn quên mật khẩu? Hãy liên hệ quản trị viên trung tâm để được hỗ trợ an toàn.</p>
      </form>
    </section>
  </main>;
}
