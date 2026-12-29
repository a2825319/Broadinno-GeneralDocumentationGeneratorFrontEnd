"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  FileText,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { planLabels, useReportUsage } from "@/hooks/useReportUsage";
import {
  requestReportUpgrade,
  type ReportLimits,
} from "@/services/api/reportGeneratorApi";

const metrics = [
  { key: "messages", label: "對話修改", icon: MessageSquareText },
  { key: "reports", label: "產生報告", icon: FileText },
] as const;

function Allowance({ limits }: { limits: ReportLimits }) {
  return (
    <dl className="my-5 divide-y divide-slate-100 border-y border-slate-100">
      {metrics.map(({ key, label, icon: Icon }) => (
        <div key={key} className="flex items-center justify-between gap-2 py-4">
          <dt className="flex items-center gap-2 text-sm text-slate-600">
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </dt>
          <dd className="text-sm text-slate-500">
            <strong className="mr-1 text-2xl font-bold tabular-nums text-[#102e53]">
              {limits[key].toLocaleString("zh-TW")}
            </strong>
            次／日
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function PricingPage() {
  const { plans, usage, usageError, refresh } = useReportUsage();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function apply() {
    if (sending) return;
    setSending(true);
    setRequestError("");
    try {
      await requestReportUpgrade();
      toast.success("已送出升級申請，請等待管理員確認。");
      setConfirming(false);
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "申請失敗，請稍後重試。",
      );
    } finally {
      await refresh();
      setSending(false);
    }
  }

  return (
    <main className="h-full overflow-auto bg-[#f5f8fd] text-[#102e53]">
      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-8 sm:py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">方案與費用</h1>
            <p className="mt-2 text-sm text-slate-600">
              登入後即可使用報告產生器，請依每天的使用量選擇會員方案。
            </p>
          </div>
          <span className="flex items-center gap-1.5 text-sm text-slate-600">
            <Clock3 className="h-4 w-4" aria-hidden />
            每天 00:00 重設（台北時間）
          </span>
        </header>
        {usageError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border border-rose-200 bg-white p-4 text-sm text-rose-800"
          >
            {usageError}
            <button onClick={() => void refresh()} className="underline">
              重試
            </button>
            <Link className="underline" href="/login?next=%2Fpricing">
              重新登入
            </Link>
          </div>
        )}
        {!plans && !usageError && <p role="status">正在讀取會員方案…</p>}
        {usage && (
          <section
            aria-label="今日剩餘額度"
            className="grid items-center gap-5 rounded-2xl bg-[#103662] p-5 text-white shadow-sm sm:grid-cols-[1fr_1fr_1fr] sm:gap-8 sm:px-7"
          >
            <div className="flex items-center justify-between gap-3 sm:block">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">今日剩餘額度</h2>
                <button
                  aria-label="重新整理額度"
                  title="重新整理額度"
                  onClick={() => void refresh()}
                  className="rounded-full p-1.5 text-blue-100 hover:bg-white/15"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-blue-100">
                {planLabels[usage.plan]}
                {usage.upgradeRequestedAt && " · 申請審核中"}
              </p>
            </div>
            {metrics.map(({ key, label }) => {
              const limit = usage.plans[usage.plan][key];
              const remaining = usage.remaining[key];
              return (
                <div key={key}>
                  <div className="mb-2 flex items-baseline justify-between gap-2 text-sm text-blue-100">
                    {label}
                    <span className="tabular-nums">
                      <strong className="text-xl text-white">
                        {remaining.toLocaleString("zh-TW")}
                      </strong>{" "}
                      / {limit.toLocaleString("zh-TW")} 次
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-teal-300"
                      style={{ width: `${(100 * remaining) / limit}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        )}
        {plans && (
          <>
            <div className="my-5 grid gap-5 md:grid-cols-2">
              {(["FREE", "PAID"] as const).map((plan) => {
                const paid = plan === "PAID";
                const current = plan === usage?.plan;
                const Icon = paid ? Sparkles : UserRound;
                return (
                  <section
                    key={plan}
                    className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm sm:p-7 ${paid ? "border-blue-300" : "border-slate-200"}`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-10 w-10 place-items-center rounded-xl ${paid ? "bg-blue-100 text-blue-700" : "bg-teal-50 text-teal-700"}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <h2 className="text-xl font-bold">{planLabels[plan]}</h2>
                      {current && (
                        <span className="ml-auto flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                          <Check className="h-3.5 w-3.5" />
                          目前方案
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      {paid
                        ? "費用與付款方式由管理員確認。提交申請不會自動扣款。"
                        : "免費使用，註冊後即可享有獨立的每日額度。"}
                    </p>
                    <Allowance limits={plans[plan]} />
                    <div className="mt-auto">
                      {current ? (
                        <Button asChild variant="outline" className="w-full">
                          <Link href="/report-generator">
                            開啟報告產生器 <ArrowRight className="h-4 w-4" />
                          </Link>
                        </Button>
                      ) : !paid ? (
                        !usage ? (
                          <Button asChild variant="outline" className="w-full">
                            <Link href="/register?next=%2Freport-generator">
                              免費註冊
                            </Link>
                          </Button>
                        ) : (
                          <p className="text-sm text-slate-600">
                            如需調回 FREE，請洽管理員。
                          </p>
                        )
                      ) : !usage ? (
                        <Button
                          asChild
                          className="w-full bg-[#1456a0] text-white hover:bg-[#103662]"
                        >
                          <Link href="/login?next=%2Fpricing">
                            登入後申請升級
                          </Link>
                        </Button>
                      ) : usage.upgradeRequestedAt ? (
                        <p
                          role="status"
                          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
                        >
                          申請審核中，核准前仍使用 FREE 額度。
                        </p>
                      ) : (
                        <>
                          {usage.upgradeDeclinedAt && (
                            <p className="mb-2 text-sm text-amber-800">
                              上次申請已退回，請與管理員確認後重新申請。
                            </p>
                          )}
                          <Button
                            disabled={sending}
                            onClick={() => {
                              setRequestError("");
                              setConfirming(true);
                            }}
                            className="w-full bg-[#1456a0] text-white hover:bg-[#103662]"
                          >
                            申請升級付費會員
                          </Button>
                        </>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
            <section className="text-sm leading-6 text-slate-600">
              <h2 className="mb-1 font-semibold text-[#102e53]">
                額度怎麼計算？
              </h2>
              <p>
                每次成功送出需求、提問或修改都算一次對話。每次成功產生 DOCX
                報告另計一次，失敗會退回額度。
              </p>
              <p>
                所有對話共用每日額度，刪除對話不會退回次數。切換方案後立即套用新上限，當日用量會保留。
              </p>
            </section>
          </>
        )}
        <Dialog
          open={confirming}
          onOpenChange={(open) => {
            if (!sending) setConfirming(open);
          }}
        >
          <DialogContent className="max-w-md bg-white text-[#102e53]">
            <DialogHeader>
              <DialogTitle>申請升級付費會員</DialogTitle>
              <DialogDescription className="leading-6 text-slate-600">
                送出後，管理員會收到申請。請與管理員確認費用及付款方式，核准後即可使用付費額度。送出申請不會自動扣款。
              </DialogDescription>
            </DialogHeader>
            {requestError && (
              <p role="alert" className="text-sm text-rose-700">
                {requestError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={sending}
                onClick={() => setConfirming(false)}
              >
                取消
              </Button>
              <Button disabled={sending} onClick={() => void apply()}>
                {sending ? "送出中…" : "確認送出申請"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
