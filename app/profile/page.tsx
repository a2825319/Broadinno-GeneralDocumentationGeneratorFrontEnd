"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Clock3,
  FileText,
  Mail,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import MembershipSessionGuard from "@/components/membership/MembershipSessionGuard";
import { useWorkspace } from "@/hooks/useWorkspace";
import { planLabels } from "@/hooks/useReportUsage";
import { fetchMyProfile, MembershipApiError, type MemberProfile } from "@/services/api/membershipAuthApi";
import { cn } from "@/utils/cn";

const panel = "min-w-0 rounded-2xl border border-[#d8e3f1] bg-white shadow-[0_2px_6px_#133c6b08]";
const metrics = [
  {
    key: "messages",
    title: "對話修改",
    Icon: MessageSquareText,
    bar: "bg-[#2563b6]",
    tint: "bg-blue-50 text-blue-700",
  },
  { key: "reports", title: "產生報告", Icon: FileText, bar: "bg-[#008782]", tint: "bg-teal-50 text-teal-700" },
] as const;
type Metric = (typeof metrics)[number]["key"];

const format = (value: number) => value.toLocaleString("zh-TW");
function displayTime(value: string | null, withTime = false) {
  if (!value) return "尚無紀錄";
  const normalized = value.replace(" ", "T").replace(/(T.*[+-]\d{2})$/, "$1:00");
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized) ? normalized : normalized + "Z");
  if (!Number.isFinite(date.getTime())) return "尚無紀錄";
  return date.toLocaleString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

function AccountDetails({ profile }: { profile: MemberProfile }) {
  const { data, user } = useWorkspace();
  const name = profile.displayName || profile.username;
  const roles = user?.id === profile.id ? data?.roleNames.join("、") : "";
  const fields = [
    { label: "登入帳號", value: profile.username, Icon: UserRound },
    { label: "電子信箱", value: profile.email, Icon: Mail },
    {
      label: "信箱驗證",
      value: profile.emailVerifiedAt ? "已驗證" : profile.emailVerificationRequired ? "待驗證" : "免驗證",
      Icon: BadgeCheck,
    },
    { label: "帳號建立日期", value: displayTime(profile.createdAt), Icon: CalendarDays },
    { label: "最近登入（台北時間）", value: displayTime(profile.lastLoginAt, true), Icon: Clock3 },
  ];
  return (
    <section className={panel} aria-label="帳號資料">
      <div className="flex items-center gap-3 rounded-t-2xl bg-gradient-to-br from-[#0c2d58] to-[#15569b] p-5 text-white">
        <span
          aria-hidden
          className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-white/30 bg-white/15 text-lg font-semibold"
        >
          {Array.from(name).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold">{name}</h2>
          <div className="mt-1 flex items-center gap-1.5 text-sm text-blue-50">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                profile.status === "ACTIVE" ? "bg-teal-300" : "bg-amber-300",
              )}
            />
            {profile.status === "ACTIVE" ? "帳號已啟用" : "帳號已停用"}
          </div>
        </div>
      </div>
      {roles && (
        <p className="mx-5 mt-5 flex items-center gap-2 break-all text-sm font-medium text-[#285885]">
          <ShieldCheck aria-hidden className="h-4 w-4 shrink-0" />
          {roles}
        </p>
      )}
      <dl className="divide-y divide-slate-100 px-5 py-2">
        {fields.map(({ label, value, Icon }) => (
          <div
            key={label}
            className="py-3 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-2 max-lg:py-2.5"
          >
            <dt className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
              <Icon aria-hidden className="h-4 w-4" />
              {label}
            </dt>
            <dd className="min-w-0 break-words text-sm font-medium text-slate-800 max-lg:text-right lg:mt-1 lg:pl-6">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Quotas({ profile }: { profile: MemberProfile }) {
  const { data } = useWorkspace();
  const today = profile.history[profile.history.length - 1];
  return (
    <section className={cn(panel, "p-5")} aria-labelledby="today-quota">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="today-quota" className="text-lg font-bold">
            今日額度
          </h2>
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#15569b]">
            {planLabels[profile.plan]}
          </span>
          {profile.upgradeRequestedAt && <span className="text-xs text-amber-700">升級審核中</span>}
        </div>
        {data?.features.reports && (
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#1757a5] hover:underline"
          >
            查看方案 <ArrowUpRight aria-hidden className="h-4 w-4" />
          </Link>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">每天 00:00 重設（台北時間）</p>
      {data && !data.features.reports && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          目前帳號未開放報告功能，以下為方案額度及過往用量。
        </p>
      )}
      <div className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-8">
        {metrics.map(({ key, title, Icon, bar, tint }) => {
          const used = today[key];
          const limit = profile.limits[key];
          const remaining = profile.remaining[key];
          return (
            <div key={key} className="tabular-nums">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <span className={cn("grid h-8 w-8 place-items-center rounded-lg", tint)}>
                  <Icon aria-hidden className="h-[18px] w-[18px]" />
                </span>
                {title}
              </div>
              <div className="mt-3 flex items-baseline gap-1.5 text-sm text-slate-600">
                剩餘{" "}
                <strong className={cn("text-2xl font-bold", remaining ? "text-[#0c2d58]" : "text-rose-700")}>
                  {format(remaining)}
                </strong>{" "}
                次
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={title + "已用比例"}
                aria-valuenow={Math.min(used, limit)}
                aria-valuemin={0}
                aria-valuemax={limit}
                aria-valuetext={`已用 ${used} 次，每日上限 ${limit} 次`}
              >
                <div
                  className={cn("h-full rounded-full", remaining ? bar : "bg-rose-500")}
                  style={{ width: `${Math.min(100, (100 * used) / limit)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                已用 {format(used)} / 每日 {format(limit)} 次
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function History({ history }: { history: MemberProfile["history"] }) {
  const [metric, setMetric] = useState<Metric>("messages");
  const values = history.map((day) => day[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((sum, n) => sum + n, 0);
  const selected = metrics.find((item) => item.key === metric)!;
  return (
    <section className={cn(panel, "p-5")} aria-labelledby="week-usage">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="week-usage" className="text-lg font-bold">
          近 7 天用量
        </h2>
        <div className="inline-flex rounded-lg bg-slate-100 p-1" role="group" aria-label="用量項目">
          {metrics.map(({ key, title }) => (
            <button
              key={key}
              type="button"
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
              className="rounded-md px-3 py-1.5 text-xs font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-[#15569b] aria-pressed:shadow-sm"
            >
              {title}
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="mt-1 text-sm text-slate-600">
        {selected.title}共 <strong className="text-[#0c2d58]">{format(total)}</strong> 次
      </p>
      <ol
        aria-label={selected.title + "每日用量"}
        className="mt-5 grid grid-cols-7 gap-1 text-center text-xs tabular-nums text-slate-600 sm:gap-4"
      >
        {history.map(({ day }, i) => {
          const isToday = i === history.length - 1;
          return (
            <li key={day} aria-label={`${day}，${values[i]} 次`} className="min-w-0">
              <div
                aria-hidden
                className="flex h-28 flex-col items-center justify-end gap-1 border-b border-slate-200"
              >
                <span className="text-[11px] font-semibold text-slate-700 sm:text-xs">{format(values[i])}</span>
                <span
                  className={cn("w-3/5 max-w-[34px] rounded-t-md", selected.bar, !isToday && "opacity-60")}
                  style={{ height: `${values[i] ? Math.max(2, (84 * values[i]) / max) : 0}px` }}
                />
              </div>
              <time
                dateTime={day}
                className={cn("mt-2 block text-[11px] sm:text-xs", isToday && "font-bold text-[#15569b]")}
              >
                {isToday ? "今天" : day.slice(5).replace("-", "/")}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ProfileContent() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((n) => n + 1);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchMyProfile(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setProfile(null);
        setError(
          err instanceof MembershipApiError && err.status === 401
            ? "登入已逾時，請重新登入。"
            : "暫時無法載入個人資料，請稍後重試。",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const onFocus = () => setRevision((n) => n + 1);
    window.addEventListener("focus", onFocus);
    const delay = profile ? Date.parse(profile.resetsAt) - Date.now() : 0;
    const timer = profile ? window.setTimeout(onFocus, delay > 0 ? delay + 500 : 60000) : undefined;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [profile]);

  return (
    <main className="h-full overflow-y-auto bg-[#f2f6fc] text-[#102e53]">
      <div className="mx-auto max-w-[1120px] px-3 py-5 sm:px-5 sm:py-7">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-800"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" />
          返回工作台
        </Link>
        <div className="mb-5 mt-3 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">個人資料</h1>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw aria-hidden className={cn("h-4 w-4", loading && "animate-spin")} />
            重新整理
          </button>
        </div>
        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-white p-5 text-sm text-rose-700">
            {error}{" "}
            <Link className="ml-2 underline" href="/login?next=%2Fprofile">
              重新登入
            </Link>
          </div>
        )}
        {!profile && loading && <p role="status">正在讀取個人資料…</p>}
        {profile && (
          <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <AccountDetails profile={profile} />
            <div className="grid min-w-0 gap-5">
              <Quotas profile={profile} />
              <History history={profile.history} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <MembershipSessionGuard>
      <ProfileContent />
    </MembershipSessionGuard>
  );
}
