"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { toast } from "sonner";

import { useTurnstile } from "@/components/auth/useTurnstile";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  loginMembership,
  MembershipApiError,
} from "@/services/api/membershipAuthApi";

const REMEMBERED_LOGIN_KEY = "membership.rememberedLogin";

export default function LoginPage() {
  const router = useRouter();
  const verification = useTurnstile("login");
  const hasPrefilledLogin = useRef(false);
  const [registerHref, setRegisterHref] = useState("/register");
  const [pending, setPending] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hasPrefilledLogin.current) return;
    hasPrefilledLogin.current = true;
    const next = new URLSearchParams(window.location.search).get("next");
    if (next) setRegisterHref(`/register?next=${encodeURIComponent(next)}`);
    const registeredLogin = window.sessionStorage.getItem(
      "membership.registeredLogin",
    );
    if (registeredLogin) {
      window.sessionStorage.removeItem("membership.registeredLogin");
      setLogin(registeredLogin);
      return;
    }
    const rememberedLogin = window.localStorage.getItem(REMEMBERED_LOGIN_KEY);
    if (!rememberedLogin) return;
    setLogin(rememberedLogin);
    setRememberMe(true);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !verification.token) return;
    setPending(false);
    try {
      setIsSubmitting(true);
      await loginMembership({
        login,
        password,
        rememberMe,
        turnstileToken: verification.token,
      });
      if (rememberMe) {
        window.localStorage.setItem(REMEMBERED_LOGIN_KEY, login.trim());
      } else {
        window.localStorage.removeItem(REMEMBERED_LOGIN_KEY);
      }
      toast.success("登入成功");
      const nextPath =
        new URLSearchParams(window.location.search).get("next") ?? "/";
      const isLocalPath =
        nextPath.startsWith("/") &&
        !nextPath.startsWith("//") &&
        !/[\\\r\n\t]/.test(nextPath);
      router.push(isLocalPath ? nextPath : "/");
    } catch (error) {
      verification.reset();
      setIsSubmitting(false);
      if (
        error instanceof MembershipApiError &&
        error.code === "EMAIL_VERIFICATION_REQUIRED"
      ) {
        setPending(true);
        return;
      }
      toast.error(error instanceof Error ? error.message : "登入失敗");
    }
  }

  return (
    <AuthLayout mode="login">
      <form className="grid gap-5" onSubmit={handleSubmit}>
        <div className="grid gap-2">
          <label
            htmlFor="login-account-input"
            className="text-sm font-semibold"
          >
            電子信箱或原帳號
          </label>
          <div className="relative">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500"
            />
            <Input
              id="login-account-input"
              placeholder="name@example.com"
              autoComplete="username"
              autoCapitalize="none"
              value={login}
              onChange={(event) => {
                setPending(false);
                setLogin(event.target.value);
              }}
              required
            />
          </div>
        </div>
        <div className="grid gap-2">
          <label
            htmlFor="login-password-input"
            className="text-sm font-semibold"
          >
            密碼
          </label>
          <div className="relative">
            <LockKeyhole
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500"
            />
            <Input
              id="login-password-input"
              autoComplete="current-password"
              placeholder="請輸入密碼"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="pr-12"
            />
            <button
              id="login-password-visibility-button"
              type="button"
              aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500 hover:text-blue-800"
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" />
              ) : (
                <Eye className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={rememberMe}
              className="h-4 w-4 accent-[#1856b7]"
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            記住帳號
          </label>
          <div className="flex items-center gap-2.5">
            <Link href="/forgot-password">忘記密碼</Link>
            <span className="h-3 border-l border-slate-300" />
            <Link href="/reset-password">重設密碼</Link>
          </div>
        </div>
        {pending && (
          <div
            role="alert"
            className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950"
          >
            這個帳號尚未驗證。請點選註冊信中的連結，再回來登入。
            <Link
              className="block underline"
              href={registerHref.replace("/register", "/verify-email")}
              onClick={() =>
                sessionStorage.setItem(
                  "membership.registeredLogin",
                  login.trim(),
                )
              }
            >
              沒收到信？補寄驗證信
            </Link>
          </div>
        )}
        {verification.widget}
        <Button
          id="login-submit-button"
          type="submit"
          disabled={isSubmitting || !verification.token}
        >
          {isSubmitting ? "登入中…" : "登入"}
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        還沒有帳號？ <Link href={registerHref}>立即註冊</Link>
      </p>
    </AuthLayout>
  );
}
