"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Close as PopoverClose } from "@radix-ui/react-popover";
import FunctionsIcon from "@mui/icons-material/Functions";
import { Bot, ChevronDown, Database, FileText, History, House, LayoutGrid, Library, LogOut, Settings } from "lucide-react";
import { toast } from "sonner";

import { useWorkspace } from "@/hooks/useWorkspace";
import { clearAuthTokens, logoutMembership } from "@/services/api/membershipAuthApi";
import { cn } from "@/utils/cn";
import {
  METRIC_FORMULA_CATEGORIES,
  getMetricFormulaCategoryLabel,
  getMetricFormulasByCategory,
  type MetricFormulaCategoryKey,
} from "@/data/metricFormula";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

function FormulaHelperDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [selectedCategory, setSelectedCategory] =
    useState<MetricFormulaCategoryKey>("solvency_analysis");
  const formulas = getMetricFormulasByCategory(selectedCategory);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[85vh] max-w-6xl overflow-hidden border-[#d6e8f4] bg-[#f8fcff] p-0">
        <div className="flex h-full min-h-0 flex-col">
          <DialogHeader className="border-b border-[#d6e8f4] bg-white px-8 py-6 text-left">
            <DialogTitle className="text-xl text-[#12344a]">
              公式小幫手
            </DialogTitle>
            <DialogDescription className="text-[#4c7187]">
              依分析主題快速查看常用授信與財務指標公式、用途與判讀重點。
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 flex-1 grid-rows-[auto,minmax(0,1fr)] gap-0 md:grid-cols-[240px,minmax(0,1fr)] md:grid-rows-1">
            <aside className="border-b border-[#d6e8f4] bg-[#f4fafe] p-4 md:min-h-0 md:border-b-0 md:border-r">
              <div className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#5b88a3]">
                分析類別
              </div>
              <div className="flex flex-wrap gap-2 md:flex-col">
                {METRIC_FORMULA_CATEGORIES.map((category) => {
                  const isSelected = category.key === selectedCategory;
                  return (
                    <button
                      key={category.key}
                      type="button"
                      onClick={() => setSelectedCategory(category.key)}
                      className={cn(
                        "rounded-2xl border px-3 py-2 text-left text-sm transition-colors",
                        isSelected
                          ? "border-[#57A6D4] bg-[#57A6D4] text-white shadow-sm"
                          : "border-[#cfe4f2] bg-white text-[#12344a] hover:border-[#57A6D4] hover:bg-[#eef7fc]",
                      )}
                    >
                      {category.label}
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="min-h-0 overflow-y-auto px-6 py-5 md:px-8">
              <div className="mb-5">
                <div className="text-lg font-semibold text-[#12344a]">
                  {getMetricFormulaCategoryLabel(selectedCategory)}
                </div>
                <div className="mt-1 text-sm text-[#5d7b90]">
                  共 {formulas.length} 項公式
                </div>
              </div>

              <div className="grid gap-4">
                {formulas.map((item) => (
                  <section
                    key={`${selectedCategory}-${item.metricName}`}
                    className="rounded-3xl border border-[#d6e8f4] bg-white p-5 shadow-[0_10px_30px_rgba(48,169,216,0.08)]"
                  >
                    <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between">
                      <div className="text-base font-semibold text-[#12344a]">
                        {item.metricName}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-[#5d7b90]">
                        <span>{item.metricNameEn}</span>
                        <span className="rounded-full border border-[#cfe4f2] bg-[#f5fbff] px-2 py-0.5 text-xs font-semibold text-[#2d689d]">
                          {item.metricAbbr}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 rounded-2xl border border-[#d9edf8] bg-[#f5fbff] px-4 py-3">
                      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5b88a3]">
                        Formula
                      </div>
                      <div className="mt-2 text-sm font-medium leading-6 text-[#12344a]">
                        {item.formula}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl bg-[#f8fbfd] px-4 py-3">
                        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5b88a3]">
                          分析用途
                        </div>
                        <div className="mt-2 text-sm leading-6 text-[#234b63]">
                          {item.analysisPurpose}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#f8fbfd] px-4 py-3">
                        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5b88a3]">
                          判讀重點
                        </div>
                        <div className="mt-2 text-sm leading-6 text-[#234b63]">
                          {item.keyInsight}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 rounded-2xl border border-[#d9edf8] bg-[#f7fbfe] px-4 py-3">
                      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5b88a3]">
                        範例
                      </div>
                      <div className="mt-2 text-sm leading-6 text-[#234b63]">
                        {item.example}
                      </div>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AccountMenu() {
  const router = useRouter();
  const { user, data } = useWorkspace();
  if (!user) return null;

  const displayName = user.displayName || user.username;
  const initials = Array.from(displayName.trim()).slice(0, 2).join("").toUpperCase();
  const roles = data?.roleNames.join("、");

  async function handleLogout() {
    try {
      await logoutMembership();
    } catch {
      // The browser can still clear its local session.
    } finally {
      clearAuthTokens();
      toast.success("已登出");
      router.replace("/login");
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`目前登入帳號：${displayName}`}
          className="flex min-w-0 items-center gap-2 rounded-xl px-1.5 py-1 text-left hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dcecff] text-sm font-extrabold text-[#164a8c] sm:h-11 sm:w-11">
            {initials}
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate text-sm font-bold text-slate-950">{displayName}</span>
            {roles ? <span title={roles} className="block max-w-28 truncate text-xs text-[#405c80]">{roles}</span> : null}
          </span>
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[#365577]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 rounded-xl border-[#d7e3f2] bg-white p-2">
        <div className="border-b border-slate-200 px-3 py-2">
          <div className="truncate text-sm font-bold text-slate-950">{displayName}</div>
          <div className="truncate text-xs text-slate-600">{user.username}</div>
          <div className="truncate text-xs text-slate-600">{user.email}</div>
        </div>
        <button type="button" onClick={handleLogout} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50">
          <LogOut aria-hidden="true" className="h-4 w-4" /> 登出
        </button>
      </PopoverContent>
    </Popover>
  );
}

const primaryLink = "flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-sm font-bold text-[#334f75] transition-colors hover:bg-blue-50 hover:text-[#0549a0] aria-[current=page]:bg-[#deecff] aria-[current=page]:text-[#064fae] sm:px-4 sm:text-base";
const menuLink = "flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#203654] hover:bg-blue-50 hover:text-[#0549a0]";

export function Navbar() {
  const pathname = usePathname();
  const { data } = useWorkspace();
  const [formulaOpen, setFormulaOpen] = useState(false);
  const features = data?.features;
  const isAuthSection = /^\/(login|forgot-password|reset-password|verify-email)(\/|$)/.test(pathname);
  const isAdmin = pathname.startsWith("/membership");
  const isApplication = ["/chatbot", "/negative-news", "/expert-knowledge", "/external-knowledge", "/report-generator"]
    .some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const applicationLinks = [
    { visible: features?.chat, href: "/chatbot", label: "授信 AI 助理", Icon: Bot },
    { visible: features?.reports, href: "/report-generator", label: "跨領域報告產生器", Icon: FileText },
    { visible: features?.reportHistory, href: "/report-generator/history", label: "舊版徵審歷史", Icon: History },
    { visible: features?.expertKnowledge, href: "/expert-knowledge", label: "專家知識庫", Icon: Library },
    { visible: features?.warehouse, href: "/external-knowledge", label: "資料倉儲", Icon: Database },
  ].filter(({ visible }) => visible);

  return (
    <div className="mx-auto grid min-h-[64px] max-w-[1680px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 sm:px-6 lg:min-h-[70px] lg:grid-cols-[1fr_auto_1fr] lg:px-10">
      <Link href="/" className="col-start-1 row-start-1 justify-self-start whitespace-nowrap py-3 text-base font-extrabold tracking-tight text-[#102e53] sm:text-xl">
        通用報告平台
      </Link>
      {!isAuthSection ? (
        <>
          <nav aria-label="主要導覽" className="col-span-2 row-start-2 flex min-w-0 items-center justify-center gap-1 pb-2 sm:gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:pb-0">
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={primaryLink}>
              <House aria-hidden="true" className="h-5 w-5" /> 工作台
            </Link>
            {applicationLinks.length > 0 ? (
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" aria-current={isApplication ? "page" : undefined} className={primaryLink}>
                    <LayoutGrid aria-hidden="true" className="h-5 w-5" /> 應用服務
                  </button>
                </PopoverTrigger>
                <PopoverContent align="center" className="grid w-64 gap-1 rounded-xl border-[#d7e3f2] bg-white p-2" onCloseAutoFocus={(event) => { if (formulaOpen) event.preventDefault(); }}>
                  {applicationLinks.map(({ href, label, Icon }) => (
                    <PopoverClose key={href} asChild>
                      <Link href={href} className={menuLink}>
                        <Icon aria-hidden="true" className="h-4 w-4" /> {label}
                      </Link>
                    </PopoverClose>
                  ))}
                  {features?.chat ? (
                    <PopoverClose asChild>
                      <button type="button" onClick={() => setFormulaOpen(true)} className={menuLink}>
                        <FunctionsIcon sx={{ fontSize: 16 }} /> 公式小幫手
                      </button>
                    </PopoverClose>
                  ) : null}
                </PopoverContent>
              </Popover>
            ) : null}
            {features?.administrationPath ? (
              <Link href={features.administrationPath} aria-current={isAdmin ? "page" : undefined} className={primaryLink}>
                <Settings aria-hidden="true" className="h-5 w-5" /> 系統管理
              </Link>
            ) : null}
          </nav>
          <FormulaHelperDialog open={formulaOpen && Boolean(features?.chat)} onOpenChange={setFormulaOpen} />
          <div className="col-start-2 row-start-1 min-w-0 justify-self-end lg:col-start-3">
            <AccountMenu />
          </div>
        </>
      ) : null}
    </div>
  );
}
