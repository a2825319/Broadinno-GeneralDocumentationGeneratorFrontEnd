"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Close as PopoverClose } from "@radix-ui/react-popover";
import FunctionsIcon from "@mui/icons-material/Functions";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Files,
  FileText,
  House,
  LayoutGrid,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { useGuestLinks, useSiteNavigation } from "@/hooks/useSiteNavigation";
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
import { Skeleton } from "./ui/skeleton";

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

const focusOutline = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8ddd]";
const menuSurface = "max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border-[#d7e4f2] bg-white p-2 text-[#183450] shadow-[0_14px_40px_rgba(16,46,83,0.14)] motion-reduce:animate-none";
const avatar = "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#123b69] text-xs font-bold text-white ring-1 ring-[#c3d7ef]";
const accountPill = "flex min-h-[44px] max-w-full items-center gap-2.5 rounded-full border border-[#dee8f4] bg-white px-1.5 pr-2.5 sm:pr-3";

function GuestAccountLink() {
  const { login, register } = useGuestLinks();
  const onLogin = usePathname() === "/login";
  return (
    <Link
      className={cn("whitespace-nowrap rounded-full bg-[#123b69] px-3 py-2 text-xs font-semibold text-white hover:bg-[#184c85] sm:text-sm", focusOutline)}
      href={onLogin ? register : login}
    >
      {onLogin ? "註冊" : "登入"}
    </Link>
  );
}

function AccountMenu() {
  const router = useRouter();
  const { user, data, isLoading } = useWorkspace();
  if (!user) {
    return isLoading ? (
      <div aria-hidden="true" className={accountPill}>
        <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
        <div className="hidden space-y-1 sm:block">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-2.5 w-12" />
        </div>
        <Skeleton className="h-2 w-3.5" />
      </div>
    ) : null;
  }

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
          className={cn(
            accountPill,
            "group text-left transition-colors hover:border-[#c7daf0] hover:bg-[#f4f8fd] data-[state=open]:border-[#c7daf0] data-[state=open]:bg-[#f4f8fd]",
            focusOutline,
          )}
        >
          <span aria-hidden="true" className={avatar}>
            {initials}
          </span>
          <span className="hidden min-w-0 max-w-[9rem] sm:block">
            <span className="block truncate text-sm font-semibold leading-tight text-[#102e53]">{displayName}</span>
            {isLoading && !data
              ? <Skeleton className="mt-1 h-2.5 w-12" />
              : roles && <span title={roles} className="block truncate text-xs leading-tight text-[#4a6380]">{roles}</span>}
          </span>
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#4a6380] transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="帳號選單"
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className={cn(menuSurface, "w-72")}
      >
        <div className="flex items-start gap-3 rounded-xl bg-[#f3f7fc] p-3">
          <span aria-hidden="true" className={cn(avatar, "h-9 w-9")}>{initials}</span>
          <div className="min-w-0">
            <div className="break-all text-sm font-semibold text-[#102e53]">{displayName}</div>
            {user.username !== displayName ? <div className="break-all text-xs text-[#4a6380]">{user.username}</div> : null}
            <div className="break-all text-xs text-[#4a6380]">{user.email}</div>
            {roles ? <div className="mt-1 break-words text-xs font-medium text-[#315b87]">{roles}</div> : null}
          </div>
        </div>
        <PopoverClose asChild>
          <Link href="/profile" className={cn("mt-1 flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-[#123b69] hover:bg-[#f1f6fd]", focusOutline)}>
            <UserRound aria-hidden="true" className="h-4 w-4 shrink-0" /> 個人資料
            <ChevronRight aria-hidden="true" className="ml-auto h-4 w-4 text-slate-500" />
          </Link>
        </PopoverClose>
        <button
          type="button"
          onClick={handleLogout}
          className={cn("mt-1 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50", focusOutline)}
        >
          <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" /> 登出
        </button>
      </PopoverContent>
    </Popover>
  );
}

const primaryLink = cn(
  "group flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-1.5 text-sm font-semibold text-[#34516f] transition-colors hover:bg-[#e9f1fb] hover:text-[#104991] sm:gap-2 sm:px-4",
  "aria-[current=page]:bg-white aria-[current=page]:text-[#104991] aria-[current=page]:shadow-sm aria-[current=page]:ring-1 aria-[current=page]:ring-inset aria-[current=page]:ring-[#c8dcf4]",
  focusOutline,
);
const menuLink = cn(
  "group flex min-h-[48px] items-center gap-3 rounded-xl px-2.5 py-1.5 text-left text-sm font-medium text-[#183450] transition-colors hover:bg-[#f1f6fd] hover:text-[#104991] aria-[current=page]:bg-[#eaf2fd] aria-[current=page]:font-semibold aria-[current=page]:text-[#104991]",
  focusOutline,
);
const menuIcon = "grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#eff5fd] text-[#245a94] group-hover:bg-[#e4effc] group-aria-[current=page]:bg-[#dceaff]";

export function Navbar() {
  const pathname = usePathname();
  const { user, features, applications, isLoading } = useSiteNavigation();
  const [formulaOpen, setFormulaOpen] = useState(false);
  const isAdmin = pathname.startsWith("/membership");
  const isReportGenerator = pathname === "/report-generator" || pathname.startsWith("/report-generator/");
  const isApplication = ["/chatbot", "/negative-news", "/expert-knowledge", "/external-knowledge"]
    .some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const denseNav = applications.length > 0 && features?.administrationPath;
  const navLink = cn(
    primaryLink,
    "max-sm:text-xs",
    denseNav && "max-[359px]:px-1 max-sm:[&>svg:first-child]:hidden lg:max-xl:gap-1 lg:max-xl:px-2",
  );
  const activeApplication = applications.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="mx-auto grid max-w-[1680px] grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(56px,auto)_auto] items-center gap-x-3 px-3 sm:grid-rows-[minmax(64px,auto)_auto] sm:px-6 lg:min-h-[72px] lg:grid-cols-[1fr_auto_1fr] lg:grid-rows-1 lg:px-10">
      <Link
        href="/"
        className={cn("col-start-1 row-start-1 flex items-center gap-1.5 justify-self-start rounded-xl text-sm font-extrabold text-[#102e53] sm:gap-2.5 sm:text-lg", focusOutline)}
      >
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2769aa] to-[#123a6b] text-white shadow-sm ring-1 ring-inset ring-white/20">
          <Files className="h-5 w-5" />
        </span>
        <span className="whitespace-nowrap">通用報告平台</span>
      </Link>
      {features ? (
        <>
          <nav aria-label="主要導覽" className="col-span-2 row-start-2 mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-0.5 justify-self-center rounded-full border border-[#e1eaf5] bg-[#f3f7fc] p-1 sm:gap-1 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:mb-0">
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={navLink}>
              <House aria-hidden="true" className="h-4 w-4 shrink-0" /> 工作台
            </Link>
            {features?.reports ? (
              <Link href="/report-generator" aria-current={isReportGenerator ? "page" : undefined} className={navLink}>
                <FileText aria-hidden="true" className="h-4 w-4 shrink-0" /> 跨領域報告產生器
              </Link>
            ) : null}
            {applications.length > 0 ? (
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" aria-current={isApplication ? "page" : undefined} className={navLink}>
                    <LayoutGrid aria-hidden="true" className="h-4 w-4 shrink-0" /> 應用服務
                    <ChevronDown aria-hidden="true" className="h-3 w-3 shrink-0 text-[#4a6380] transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none sm:h-3.5 sm:w-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  aria-label="應用服務"
                  align="center"
                  sideOffset={10}
                  collisionPadding={12}
                  className={cn(menuSurface, "grid w-72 gap-0.5")}
                  onCloseAutoFocus={(event) => { if (formulaOpen) event.preventDefault(); }}
                >
                  {applications.map(({ href, label, Icon }) => (
                    <PopoverClose key={href} asChild>
                      <Link href={href} aria-current={activeApplication?.href === href ? "page" : undefined} className={menuLink}>
                        <span className={menuIcon}><Icon aria-hidden="true" className="h-4 w-4" /></span>
                        <span className="flex-1">{label}</span>
                        {activeApplication?.href === href
                          ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-[#104991]" />
                          : <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#52708e]" />}
                      </Link>
                    </PopoverClose>
                  ))}
                  {features?.chat ? (
                    <div className="mt-1 border-t border-[#e1eaf5] pt-1">
                      <PopoverClose asChild>
                        <button type="button" onClick={() => setFormulaOpen(true)} className={cn(menuLink, "w-full")}>
                          <span className={menuIcon}><FunctionsIcon aria-hidden="true" sx={{ fontSize: 16 }} /></span>
                          <span className="flex-1">公式小幫手</span>
                          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#52708e]" />
                        </button>
                      </PopoverClose>
                    </div>
                  ) : null}
                </PopoverContent>
              </Popover>
            ) : null}
            {features?.administrationPath ? (
              <Link href={features.administrationPath} aria-current={isAdmin ? "page" : undefined} className={navLink}>
                <Settings aria-hidden="true" className="h-4 w-4 shrink-0" /> 系統管理
              </Link>
            ) : null}
          </nav>
          <FormulaHelperDialog open={formulaOpen && Boolean(features?.chat)} onOpenChange={setFormulaOpen} />
        </>
      ) : null}
      <div className="col-start-2 row-start-1 flex items-center justify-self-end lg:col-start-3">
        {!user && !isLoading ? <GuestAccountLink /> : <AccountMenu />}
      </div>
    </div>
  );
}
