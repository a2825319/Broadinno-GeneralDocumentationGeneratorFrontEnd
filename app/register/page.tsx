"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleX,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { useTurnstile } from "@/components/auth/useTurnstile";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MembershipApiError,
  registerMembership,
} from "@/services/api/membershipAuthApi";

const fields = [
  {
    name: "email",
    icon: Mail,
    placeholder: "name@example.com",
    label: "電子信箱（登入帳號）",
    type: "email",
    autoComplete: "username",
  },
  {
    name: "displayName",
    icon: UserRound,
    placeholder: "請輸入顯示名稱",
    label: "顯示名稱",
    type: "text",
    autoComplete: "nickname",
  },
  {
    name: "password",
    icon: LockKeyhole,
    placeholder: "請輸入 8 至 16 碼密碼",
    label: "密碼",
    type: "password",
    autoComplete: "new-password",
  },
  {
    name: "confirmPassword",
    icon: ShieldCheck,
    placeholder: "請再次輸入密碼",
    label: "確認密碼",
    type: "password",
    autoComplete: "new-password",
  },
] as const;
type Field = (typeof fields)[number]["name"];
const emailPattern =
  /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;

export default function RegisterPage() {
  const router = useRouter();
  const verification = useTurnstile("register");
  const [loginHref, setLoginHref] = useState("/login");
  const [values, setValues] = useState({
    email: "",
    displayName: "",
    password: "",
    confirmPassword: "",
  });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailConflict, setEmailConflict] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next) setLoginHref(`/login?next=${encodeURIComponent(next)}`);
  }, []);

  const email = values.email.trim();
  const displayName = values.displayName.trim();
  const { password, confirmPassword } = values;
  const invalidCharacters = /[^!-~]/.test(password);
  const rules = [
    { label: "8 至 16 碼", met: password.length >= 8 && password.length <= 16 },
    { label: "英文字母", met: /[a-zA-Z]/.test(password) },
    { label: "數字", met: /[0-9]/.test(password) },
    {
      label: "符號（如 ! @ #）",
      met: /[^a-zA-Z0-9]/.test(password) && !invalidCharacters,
    },
  ];
  const errors: Partial<Record<Field, string>> = {};
  if (!email) errors.email = "請輸入電子信箱。";
  else if (
    email.length > 254 ||
    email.indexOf("@") > 64 ||
    !emailPattern.test(email)
  )
    errors.email = "請輸入有效的電子信箱，例如 name@example.com。";
  else if (emailConflict) errors.email = emailConflict;
  if (!displayName) errors.displayName = "請輸入顯示名稱。";
  else if (Array.from(displayName).length > 100)
    errors.displayName = "顯示名稱最多 100 個字元。";
  if (!password) errors.password = "請輸入密碼。";
  else if (invalidCharacters)
    errors.password = "請使用半形英文字母、數字和符號，不可有空白。";
  else if (password.length > 16)
    errors.password = "密碼超過 16 碼，請縮短密碼。";
  else if (!rules.every((rule) => rule.met))
    errors.password = "請完成上方所有密碼條件。";
  if (!confirmPassword) errors.confirmPassword = "請再次輸入密碼。";
  else if (confirmPassword !== password)
    errors.confirmPassword = "兩次輸入的密碼不一致。";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !verification.token) return;
    setSubmitted(true);
    const form = event.currentTarget;
    const invalid = fields.find(({ name }) => errors[name])?.name;
    if (invalid) {
      form.querySelector<HTMLInputElement>(`[name="${invalid}"]`)?.focus();
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const result = await registerMembership({
        displayName,
        email,
        password,
        turnstileToken: verification.token,
      });
      window.sessionStorage.setItem(
        "membership.registeredLogin",
        result.username,
      );
      const query = new URLSearchParams(window.location.search);
      const params = new URLSearchParams({
        delivery: result.verificationSent ? "sent" : "failed",
      });
      if (query.get("next")) params.set("next", query.get("next")!);
      router.replace(`/verify-email?${params}`);
    } catch (err) {
      verification.reset();
      setIsSubmitting(false);
      if (err instanceof MembershipApiError && err.status === 409) {
        setEmailConflict(err.message);
        form.querySelector<HTMLInputElement>('[name="email"]')?.focus();
      } else {
        setError(
          err instanceof MembershipApiError
            ? err.message
            : "註冊失敗，請檢查網路連線後再試。",
        );
      }
    }
  }

  return (
    <AuthLayout mode="register">
      <form
        noValidate
        className="grid gap-4 text-sm font-medium text-slate-700"
        onSubmit={handleSubmit}
      >
        {fields.map(
          ({
            name: field,
            type,
            label,
            autoComplete,
            icon: Icon,
            placeholder,
          }) => {
            const id = `register-${field}`;
            const showError =
              submitted ||
              touched[field] ||
              (field === "confirmPassword" && !!confirmPassword) ||
              (field === "password" &&
                (password.length > 16 || invalidCharacters));
            const message = showError ? errors[field] : undefined;
            return (
              <div className="grid gap-1.5" key={field}>
                <label
                  htmlFor={id}
                  className="flex items-center gap-2 font-semibold"
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className="text-xs font-medium text-rose-700"
                  >
                    必填
                  </span>
                </label>
                <div className="relative">
                  <Icon
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500"
                  />
                  <Input
                    id={id}
                    name={field}
                    required
                    readOnly={isSubmitting}
                    type={type === "password" && showPassword ? "text" : type}
                    autoComplete={autoComplete}
                    minLength={type === "password" ? 8 : undefined}
                    autoCapitalize="none"
                    placeholder={placeholder}
                    value={values[field]}
                    onBlur={() =>
                      setTouched((previous) => ({ ...previous, [field]: true }))
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      setValues((previous) => ({
                        ...previous,
                        [field]: value,
                      }));
                      if (field === "email") setEmailConflict("");
                      setError("");
                    }}
                    aria-invalid={!!message}
                    aria-describedby={
                      [
                        field === "password" && "password-rules",
                        message && `${id}-error`,
                      ]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    className={field === "password" ? "pr-12" : undefined}
                  />
                  {field === "password" && (
                    <button
                      type="button"
                      aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500 hover:text-teal-800"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
                {field === "password" && (
                  <div
                    id="password-rules"
                    className="text-xs font-normal text-slate-600"
                  >
                    <p>請使用半形字元，不可含空白，並符合以下條件。</p>
                    <ul
                      aria-live="polite"
                      className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 sm:flex sm:flex-wrap"
                    >
                      {rules.map(({ label, met }) => {
                        const Icon = met ? CheckCircle2 : CircleX;
                        return (
                          <li
                            key={label}
                            className={`flex items-center gap-1 ${met ? "text-emerald-700" : "text-red-600"}`}
                          >
                            <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                            <span className="sr-only">
                              {met ? "已符合" : "尚未符合"}
                            </span>
                            {label}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {message && (
                  <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-xs font-medium text-rose-700"
                  >
                    {message}
                  </p>
                )}
              </div>
            );
          },
        )}
        {emailConflict && (
          <Link
            href={loginHref.replace("/login", "/verify-email")}
            onClick={() =>
              sessionStorage.setItem("membership.registeredLogin", email)
            }
          >
            補寄驗證信
          </Link>
        )}
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        {verification.widget}
        <Button type="submit" disabled={isSubmitting || !verification.token}>
          {isSubmitting ? "註冊中…" : "建立帳號"}
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        已有帳號？ <Link href={loginHref}>返回登入</Link>
      </p>
    </AuthLayout>
  );
}
