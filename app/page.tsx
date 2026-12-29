"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, BookOpen, Bot, Building2, ChevronRight, FilePlus2, FileText, MessagesSquare, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";

import MembershipSessionGuard from "@/components/membership/MembershipSessionGuard";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/hooks/useWorkspace";
import { fetchWorkspace, type WorkspaceItem } from "@/services/api/workspaceApi";
import styles from "./workspace.module.css";

const recentTime = new Intl.RelativeTimeFormat("zh-TW", { numeric: "auto" });
const dateTime = new Intl.DateTimeFormat("zh-TW", { dateStyle: "medium", timeStyle: "short" });

function formatUpdatedAt(value: string) {
  const normalized = value.replace(" ", "T").replace(/(T.*[+-]\d{2})$/, "$1:00");
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized) ? normalized : `${normalized}Z`);
  if (!Number.isFinite(date.getTime())) return { label: value };
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  const label = minutes === 0
    ? "剛剛"
    : minutes < 60
      ? recentTime.format(-minutes, "minute")
      : minutes < 1440
        ? recentTime.format(-Math.floor(minutes / 60), "hour")
        : minutes < 10080
          ? recentTime.format(-Math.floor(minutes / 1440), "day")
          : dateTime.format(date);
  return { label, date: date.toISOString(), title: dateTime.format(date) };
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return <h2 className={styles.sectionTitle} id={id}>{children}</h2>;
}

type Action = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  teal?: boolean;
};

function ServiceCard({ action }: { action: Action }) {
  const Icon = action.icon;
  return (
    <article className={`${styles.serviceCard}${action.teal ? ` ${styles.teal}` : ""}`}>
      <span className={styles.serviceIcon}><Icon aria-hidden="true" /></span>
      <div className={styles.serviceContent}>
        <h3>{action.title}</h3>
        <p>{action.description}</p>
        <Link href={action.href} className={styles.serviceLink} aria-label={`開啟${action.title}`}>
          開啟應用 <ChevronRight aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function QuickAction({ action }: { action: Action }) {
  const Icon = action.icon;
  return (
    <Link href={action.href} className={`${styles.quickAction}${action.teal ? ` ${styles.teal}` : ""}`}>
      <span className={styles.actionIcon}><Icon aria-hidden="true" /></span>
      <span><strong>{action.title}</strong><small>{action.description}</small></span>
      <ChevronRight aria-hidden="true" className={styles.chevron} />
    </Link>
  );
}

function RecentRow({ item }: { item: WorkspaceItem }) {
  const isChat = item.kind === "chat";
  const href = isChat ? "/chatbot" : "/report-generator";
  const Icon = isChat ? MessagesSquare : FileText;
  const time = formatUpdatedAt(item.updatedAt);
  return (
    <tr>
      <th scope="row">
        <Link className={styles.recentLink} href={`${href}?thread=${encodeURIComponent(item.id)}`}>
          <span className={`${styles.recentIcon}${isChat ? "" : ` ${styles.teal}`}`}><Icon aria-hidden="true" /></span>
          <span>{item.title}</span>
        </Link>
      </th>
      <td><span className={`${styles.badge}${isChat ? "" : ` ${styles.teal}`}`}>{isChat ? "AI 問答" : "報告文件"}</span></td>
      <td><time dateTime={time.date} title={time.title}>{time.label}</time></td>
      <td aria-hidden="true"><ChevronRight className={styles.chevron} /></td>
    </tr>
  );
}

function ServiceCardSkeleton() {
  return (
    <div className={styles.serviceCard} aria-hidden="true">
      <Skeleton className={styles.serviceIcon} />
      <div className={`${styles.serviceContent} flex flex-col justify-center gap-2`}>
        <Skeleton className="h-5 w-3/4 max-w-[9rem]" />
        <Skeleton className="mt-1 h-3 w-full max-w-[15rem]" />
        <Skeleton className="h-3 w-4/5 max-w-[12rem]" />
        <Skeleton className="mt-1 h-10 w-24 rounded-lg" />
      </div>
    </div>
  );
}

function RecentRowSkeleton() {
  return (
    <tr aria-hidden="true">
      <td>
        <div className={styles.recentLink}>
          <Skeleton className={styles.recentIcon} />
          <Skeleton className="h-3 w-2/3 max-w-[10rem]" />
        </div>
      </td>
      <td><Skeleton className="h-5 w-11 rounded-full sm:w-14" /></td>
      <td><Skeleton className="h-3 w-10 sm:w-16" /></td>
      <td />
    </tr>
  );
}

function QuickActionSkeleton() {
  return (
    <div className={styles.quickAction} aria-hidden="true">
      <Skeleton className={styles.actionIcon} />
      <div className="space-y-2">
        <Skeleton className="h-4 w-2/3 max-w-[8rem]" />
        <Skeleton className="h-3 w-4/5 max-w-[12rem]" />
      </div>
      <Skeleton className="h-3 w-3" />
    </div>
  );
}

const chatService: Action = {
  title: "授信 AI 助理",
  description: "查詢公司財報與授信風險，接續先前的對話。",
  href: "/chatbot",
  icon: Bot,
};
const reportService: Action = {
  title: "跨領域報告產生器",
  description: "用範例或自備資料建立大綱，產出 DOCX 報告。",
  href: "/report-generator",
  icon: FileText,
  teal: true,
};
const quickChatActions: Action[] = [
  { title: "查詢公司財報", description: "使用財報查詢範本開始對話", href: "/chatbot?new=1&quick=financial-report", icon: Building2 },
  { title: "開始 AI 問答", description: "查詢授信、財務與風險資訊", href: "/chatbot?new=1", icon: MessagesSquare, teal: true },
];
const newReportAction: Action = {
  title: "建立新報告",
  description: "開始規劃大綱與建立報告文件",
  href: "/report-generator?new=1",
  icon: FilePlus2,
};

export default function Home() {
  return (
    <MembershipSessionGuard fallback={<WorkspaceContent sessionPending />}>
      <WorkspaceContent />
    </MembershipSessionGuard>
  );
}

function WorkspaceContent({ sessionPending = false }: { sessionPending?: boolean }) {
  const { data, user, isLoading, hasError, reload } = useWorkspace();
  const [additionalItems, setAdditionalItems] = useState<WorkspaceItem[]>([]);
  const [moreAvailable, setMoreAvailable] = useState<boolean | null>(null);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const showSkeleton = sessionPending || (isLoading && !data);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!showSkeleton && window.location.hash === "#workspace-recent") {
      document.getElementById("workspace-recent")?.scrollIntoView();
    }
  }, [showSkeleton]);

  const features = showSkeleton ? undefined : data?.features;
  const items = showSkeleton ? [] : [...(data?.recentWork ?? []), ...additionalItems];
  const canLoadMore = !showSkeleton && (moreAvailable ?? data?.hasMore);
  const services = [features?.chat ? chatService : null, features?.reports ? reportService : null]
    .filter((service): service is Action => service !== null);
  const quickActions = [...(features?.chat ? quickChatActions : []), ...(features?.reports ? [newReportAction] : [])];

  async function loadMore() {
    if (moreLoading) return;
    const request = new AbortController();
    controller.current = request;
    setMoreLoading(true);
    setMoreError(false);
    try {
      const offset = nextOffset ?? items.length;
      const result = await fetchWorkspace({ offset, limit: 25, signal: request.signal });
      if (!request.signal.aborted) {
        const seen = new Set(items.map(({ kind, id }) => `${kind}:${id}`));
        setAdditionalItems((current) => [
          ...current,
          ...result.recentWork.filter(({ kind, id }) => !seen.has(`${kind}:${id}`)),
        ]);
        setMoreAvailable(result.hasMore);
        setNextOffset(offset + result.recentWork.length);
      }
    } catch {
      if (!request.signal.aborted) setMoreError(true);
    } finally {
      if (!request.signal.aborted) setMoreLoading(false);
    }
  }

  return (
    <main className={styles.workspace}>
      <div className={styles.container}>
        <section className={styles.hero} aria-labelledby="workspace-title">
          <div>
            <p className={styles.welcome}>{user && !sessionPending ? `歡迎回來，${user.displayName || user.username}` : "歡迎回來"}</p>
            <h1 id="workspace-title">通用報告平台</h1>
            <p className={styles.subtitle}>AI 問答與跨領域報告生成</p>
          </div>
        </section>

        {showSkeleton || moreLoading ? (
          <p role="status" className="sr-only">{showSkeleton ? "正在載入工作台" : "正在載入更多工作紀錄"}</p>
        ) : null}

        {hasError && !showSkeleton ? (
          <p className={styles.error} role="alert">
            工作台載入失敗。 <button type="button" className={styles.textButton} onClick={reload}>重試</button>
          </p>
        ) : null}

        <div className={styles.columns}>
          <div className={styles.primaryColumn}>
            <section aria-labelledby="workspace-services" aria-busy={showSkeleton}>
              <SectionTitle id="workspace-services">應用服務</SectionTitle>
              <div className={styles.serviceGrid}>
                {showSkeleton
                  ? [0, 1].map((card) => <ServiceCardSkeleton key={card} />)
                  : services.map((action) => <ServiceCard key={action.href} action={action} />)}
              </div>
              {!showSkeleton && !hasError && services.length === 0 ? (
                <p className={styles.empty}>目前沒有可使用的應用服務。</p>
              ) : null}
            </section>

            <section aria-labelledby="workspace-recent" aria-busy={showSkeleton || moreLoading}>
              <div className={styles.sectionHeading}>
                <SectionTitle id="workspace-recent">最近工作</SectionTitle>
                {canLoadMore ? (
                  <button type="button" className={styles.textButton} onClick={() => void loadMore()} disabled={moreLoading}>
                    {moreLoading ? "載入中…" : additionalItems.length ? "載入更多" : "查看全部"}
                    <ChevronRight aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <div className={styles.tablePanel}>
                <table className={styles.table}>
                  <thead><tr><th scope="col">項目名稱</th><th scope="col">類型</th><th scope="col">最近更新</th><td /></tr></thead>
                  <tbody>
                    {items.map((item) => <RecentRow key={`${item.kind}:${item.id}`} item={item} />)}
                    {showSkeleton || moreLoading
                      ? [0, 1, 2].map((row) => <RecentRowSkeleton key={row} />)
                      : items.length === 0 && (
                        <tr><td colSpan={4} className={styles.tableEmpty}>{hasError ? "目前無法取得工作紀錄。" : "目前沒有工作紀錄。"}</td></tr>
                      )}
                  </tbody>
                </table>
                {moreError ? <p className={styles.error} role="alert">無法載入更多工作紀錄，請重試。</p> : null}
              </div>
            </section>
          </div>

          <aside className={styles.sideColumn} aria-label="工作台捷徑">
            {showSkeleton || quickActions.length > 0 ? (
              <section className={styles.panel} aria-labelledby="workspace-quick-start" aria-busy={showSkeleton}>
                <SectionTitle id="workspace-quick-start">快速開始</SectionTitle>
                <div className={styles.quickList}>
                  {showSkeleton
                    ? [0, 1].map((action) => <QuickActionSkeleton key={action} />)
                    : quickActions.map((action) => <QuickAction key={action.href} action={action} />)}
                </div>
              </section>
            ) : null}

            {features?.administrationPath ? (
              <section className={styles.panel} aria-labelledby="workspace-admin">
                <SectionTitle id="workspace-admin">系統管理</SectionTitle>
                <Link href={features.administrationPath} className={`${styles.quickAction} ${styles.adminAction}`}>
                  <span className={styles.actionIcon}><ShieldCheck aria-hidden="true" /></span>
                  <span><strong>會員權限管理</strong><small>帳號、角色與授權設定</small></span>
                  <span className={styles.adminLink}>管理權限 <ChevronRight aria-hidden="true" /></span>
                </Link>
              </section>
            ) : null}

            {!sessionPending && (
              <Link href="/profile" className={styles.guide}>
                <UserRound aria-hidden="true" />
                <strong>個人資料</strong>
                <span>帳號、方案與使用量</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            )}

            {sessionPending ? (
              <div className={styles.guide} aria-hidden="true">
                <Skeleton className="h-5 w-5 shrink-0" />
                <Skeleton className="h-4 w-16 shrink-0" />
                <Skeleton className="h-3 w-1/2 max-w-[10rem]" />
              </div>
            ) : (
              <Link href="/guide" className={styles.guide}>
                <BookOpen aria-hidden="true" />
                <strong>使用指南</strong>
                <span>了解平台功能與操作方式</span>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
