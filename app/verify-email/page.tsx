"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, Mail } from "lucide-react";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MembershipApiError,
  requestMembershipEmailVerification,
  verifyMembershipEmail,
} from "@/services/api/membershipAuthApi";

type Stage = "checking" | "sent" | "failed" | "invalid" | "verified" | "resend";
const messages = {
  checking: ["正在驗證信箱", "請稍候，我們正在確認驗證連結。"],
  sent: ["請查看註冊信", "請點選信中的「驗證電子信箱」，完成後即可登入。"],
  failed: [
    "驗證信寄送失敗",
    "帳號已建立，尚未開通。請稍後補寄，不需要重新註冊。",
  ],
  invalid: ["無法完成驗證", "請使用最新一封驗證信，或申請補寄。"],
  verified: ["信箱驗證完成", "現在可以使用註冊信箱和密碼登入，開始製作報告。"],
  resend: ["補寄驗證信", "輸入註冊時使用的電子信箱，即可申請補寄。"],
};

export default function VerifyEmailPage() {
  const [stage, setStage] = useState<Stage>("checking");
  const [loginHref, setLoginHref] = useState("/login");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const query = new URLSearchParams(window.location.search);
    const next = query.get("next");
    if (next) setLoginHref(`/login?next=${encodeURIComponent(next)}`);
    setEmail(sessionStorage.getItem("membership.registeredLogin") || "");
    const hash = window.location.hash;
    if (!hash) {
      const delivery = query.get("delivery");
      setStage(
        delivery === "sent" || delivery === "failed" ? delivery : "resend",
      );
      if (delivery === "sent" || delivery === "failed") setSeconds(60);
      return;
    }
    // Keep the credential out of the HTTP URL, browser history and storage.
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
    const token = new URLSearchParams(hash.slice(1)).get("token") || "";
    if (!/^[A-Za-z0-9_-]{64}$/.test(token)) {
      setStage("invalid");
      return;
    }
    verifyMembershipEmail(token)
      .then(() => setStage("verified"))
      .catch((err) => {
        setStage("invalid");
        setError(
          err instanceof MembershipApiError
            ? err.message
            : "連線失敗，請重新開啟信中的連結。",
        );
      });
  }, []);

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || seconds) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await requestMembershipEmailVerification(email.trim());
      sessionStorage.setItem("membership.registeredLogin", email.trim());
      setStage("resend");
      setNotice(
        "已收到申請。若此信箱尚待驗證且未達寄送上限，系統會補寄驗證信。",
      );
      setSeconds(60);
    } catch (err) {
      setError(
        err instanceof MembershipApiError
          ? err.message
          : "暫時無法申請補寄，請稍後再試。",
      );
    } finally {
      setBusy(false);
    }
  }

  const [title, description] = messages[stage];
  return (
    <AuthLayout mode="register" title={title} description={description}>
      <div className="grid gap-5">
        {stage === "checking" && (
          <LoaderCircle
            aria-hidden
            className="size-8 animate-spin text-blue-700"
          />
        )}
        {stage === "verified" && (
          <CheckCircle2 aria-hidden className="size-10 text-emerald-700" />
        )}
        {stage !== "checking" && stage !== "verified" && (
          <form onSubmit={resend} className="grid gap-4">
            <label
              htmlFor="verification-email"
              className="text-sm font-semibold"
            >
              註冊信箱 <span className="text-rose-700">必填</span>
            </label>
            <div className="relative">
              <Mail
                aria-hidden
                className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-slate-500"
              />
              <Input
                id="verification-email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                disabled={busy}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setNotice("");
                  setError("");
                }}
                placeholder="name@example.com"
              />
            </div>
            <p className="text-sm leading-6 text-slate-600">
              沒收到信？請查看垃圾郵件，搜尋寄件人
              <span className="block break-all font-medium text-slate-800">
                noreply@notify.broadinno.com.tw
              </span>
              每小時最多 5 封，請使用最新一封的連結。
            </p>
            {error && (
              <p role="alert" className="text-sm text-rose-700">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="text-sm text-emerald-800">
                {notice}
              </p>
            )}
            <Button type="submit" disabled={busy || seconds > 0}>
              {busy
                ? "申請中…"
                : seconds
                  ? `${seconds} 秒後可補寄`
                  : "補寄驗證信"}
            </Button>
          </form>
        )}
        {stage !== "checking" && (
          <Link href={loginHref} className="text-center font-semibold">
            {stage === "verified" ? "前往登入" : "返回登入"}
          </Link>
        )}
      </div>
    </AuthLayout>
  );
}
