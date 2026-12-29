"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  FileText,
  MessageSquareText,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { planLabels } from "@/hooks/useReportUsage";
import {
  fetchAdminReportUsage,
  type AdminReportUsage,
} from "@/services/api/membershipAdminApi";
import { cn } from "@/utils/cn";

const initialQuery = { page: 1, keyword: "", plan: "" };
const number = (value: number) => value.toLocaleString("zh-TW");

function QuotaMeter({
  label,
  used,
  remaining,
  limit,
}: {
  label: string;
  used: number;
  remaining: number;
  limit: number;
}) {
  return (
    <div className="min-w-0 tabular-nums">
      <div className="mb-1 text-xs font-medium text-slate-500 lg:sr-only">
        {label}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <strong
          className={remaining === 0 ? "text-rose-700" : "text-slate-900"}
        >
          {remaining === 0 ? "已用完" : `剩餘 ${number(remaining)} 次`}
        </strong>
        <span className="text-xs text-slate-500">
          已用 {number(used)} / {number(limit)}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={cn(
            "h-full rounded-full",
            remaining === 0 ? "bg-rose-500" : "bg-teal-500",
          )}
          style={{ width: `${Math.min(100, (100 * used) / limit)}%` }}
        />
      </div>
    </div>
  );
}

export default function ReportUsagePanel({
  preview = false,
}: {
  preview?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [keyword, setKeyword] = useState("");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<AdminReportUsage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const Heading = preview ? "h2" : "h1";
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    fetchAdminReportUsage({ ...query, pageSize: preview ? 3 : 20 }, signal)
      .then((result) => {
        if (signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
        if (query.page > lastPage) {
          setQuery({ ...query, page: lastPage });
          return;
        }
        setData(result);
      })
      .catch((err) => {
        if (!signal.aborted) {
          setData(null);
          setError(
            err instanceof Error ? err.message : "用量載入失敗，請再試一次。",
          );
        }
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [preview, query, revision]);

  useEffect(() => {
    if (!data) return;
    const delay = Date.parse(data.resetsAt) - Date.now();
    const timer = window.setTimeout(
      () => setQuery((current) => ({ ...current, page: 1 })),
      delay > 0 ? delay + 500 : 60000,
    );
    return () => window.clearTimeout(timer);
  }, [data]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const metrics = [
    {
      icon: Users,
      label: "今日使用人數",
      value: data?.usedMembers,
      unit: "人",
    },
    {
      icon: MessageSquareText,
      label: "對話修改",
      value: data?.used.messages,
      unit: "次",
    },
    {
      icon: FileText,
      label: "產生報告",
      value: data?.used.reports,
      unit: "次",
    },
  ];

  return (
    <section
      aria-label="今日剩餘額度用量區"
      aria-busy={loading}
      className="mb-5 text-sm text-slate-700"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Heading
            className={cn(
              "font-semibold text-slate-950",
              preview ? "text-lg" : "text-2xl",
            )}
          >
            今日剩餘額度用量區
          </Heading>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {data && <time dateTime={data.day}>{data.day} · </time>}每天 00:00
            重設（台北時間）
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
            aria-label="重新整理用量"
          >
            <RefreshCw aria-hidden className={loading ? "animate-spin" : ""} />
            重新整理
          </Button>
          {preview && (
            <Link
              href="/membership/report-usage"
              className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
            >
              查看全部用量 <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
      {!preview && (
        <form
          role="search"
          className="mb-4 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery({ ...query, keyword: keyword.trim(), page: 1 });
          }}
        >
          <Input
            type="search"
            className="w-full bg-white lg:flex-1"
            placeholder="搜尋姓名、帳號或電子信箱"
            aria-label="搜尋會員"
            maxLength={150}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <select
            aria-label="會員方案"
            className="h-9 flex-1 rounded-md border border-slate-200 bg-white pl-3 pr-8 lg:flex-none"
            value={query.plan}
            onChange={(event) =>
              setQuery({
                plan: event.target.value,
                keyword: keyword.trim(),
                page: 1,
              })
            }
          >
            <option value="">全部方案</option>
            <option value="FREE">FREE 會員</option>
            <option value="PAID">付費會員</option>
          </select>
          <Button
            type="submit"
            className="bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Search aria-hidden />
            搜尋
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setKeyword("");
              setQuery(initialQuery);
            }}
          >
            清除
          </Button>
        </form>
      )}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-700"
        >
          {error}
          <button className="ml-3 underline" onClick={refresh}>
            重試
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <dl className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-indigo-50/50">
            {metrics.map(({ icon: Icon, label, value, unit }) => (
              <div key={label} className="p-3 sm:px-5 sm:py-4">
                <dt className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Icon
                    className="hidden h-4 w-4 text-indigo-600 sm:block"
                    aria-hidden
                  />
                  {label}
                </dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
                  {value === undefined ? "—" : number(value)}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    {unit}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span>
              {preview
                ? "依今日對話用量排序，最多顯示 3 人"
                : `符合條件的會員共 ${data ? number(data.total) : "—"} 人，統計包含所有分頁`}
            </span>
            <span>進度條顯示已用比例</span>
          </div>
          <div
            aria-hidden
            className="hidden grid-cols-3 gap-6 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-600 lg:grid"
          >
            <span>會員與方案</span>
            <span>對話修改</span>
            <span>產生報告</span>
          </div>
          {loading && (
            <p className="sr-only" role="status">
              正在載入會員用量
            </p>
          )}
          {loading && !data && <Skeleton className="m-4 h-24" />}
          {data && data.users.length === 0 && (
            <p role="status" className="p-8 text-center text-slate-500">
              找不到符合條件的會員。
            </p>
          )}
          {data && (
            <ul className="divide-y divide-slate-100">
              {data.users.map((user) => (
                <li
                  key={user.id}
                  className="grid items-center gap-4 px-4 py-4 hover:bg-slate-50 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 lg:px-5"
                >
                  <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-all font-semibold text-slate-950">
                        {user.displayName || user.username}
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-xs font-medium",
                          user.plan === "PAID"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {planLabels[user.plan]}
                      </span>
                      {user.status === "INACTIVE" && (
                        <span className="text-xs text-rose-700">已停用</span>
                      )}
                    </div>
                    {user.username !== user.displayName && (
                      <p className="mt-1 break-all text-xs text-slate-500">
                        {user.username}
                      </p>
                    )}
                  </div>
                  <QuotaMeter
                    label="對話修改"
                    used={user.used.messages}
                    remaining={user.remaining.messages}
                    limit={data.plans[user.plan].messages}
                  />
                  <QuotaMeter
                    label="產生報告"
                    used={user.used.reports}
                    remaining={user.remaining.reports}
                    limit={data.plans[user.plan].reports}
                  />
                </li>
              ))}
            </ul>
          )}
          {!preview && data && pages > 1 && (
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-3">
              <Button
                variant="outline"
                size="sm"
                disabled={loading || data.page <= 1}
                onClick={() => setQuery({ ...query, page: data.page - 1 })}
              >
                上一頁
              </Button>
              <span className="text-xs tabular-nums">
                第 {data.page} / {pages} 頁
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || data.page >= pages}
                onClick={() => setQuery({ ...query, page: data.page + 1 })}
              >
                下一頁
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
