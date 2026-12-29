"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useReportUsage, planLabels } from "@/hooks/useReportUsage";
import { ChevronLeft, ChevronRight, Download, Eye, FileText, GitBranch, History, Loader2, MessageSquarePlus, PanelRight, Send, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { MembershipRouteGuard } from "@/components/membership/authorization";
import MembershipSessionGuard from "@/components/membership/MembershipSessionGuard";
import { OUTLINE_CHANGE_COLORS, type OutlineViewMode } from "@/components/report-generator/OutlineChangeText";
import { OutlinePreview } from "@/components/report-generator/OutlinePreview";
import { ReportWorkflowGraph, type ReportWorkflowKind } from "@/components/report-generator/ReportWorkflowGraph";
import { MODULE_PERMISSIONS } from "@/data/modulePermissions";
import { ReportDocumentGenerationError, deleteReportThread, fetchReportQuickStarts, fetchReportThreads, generateReportThreadDocumentWithProgress, sendReportThreadMessage } from "@/services/api/reportGeneratorApi";
import type { ReportConversationThread, ReportQuickStart } from "@/types/reportGenerator";

const OUTLINE_WIDTH_STORAGE_KEY = "aitc-report-generator-outline-width-v1";
const DEFAULT_OUTLINE_WIDTH = 340;
const MIN_OUTLINE_WIDTH = 260;
const MAX_OUTLINE_WIDTH = 800;
const MIN_CHAT_WIDTH = 360;
const HISTORY_PANEL_WIDTH = 290;
const ACTIVE_PANEL_BUTTON_CLASS = "border-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-100 hover:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
const ACTIVE_OUTLINE_MODE_CLASS = "border-[#15803D] bg-[#15803D] text-white shadow-md ring-2 ring-[#BBF7D0] hover:border-[#166534] hover:bg-[#166534] hover:text-white dark:border-green-500 dark:bg-green-700 dark:text-white dark:ring-green-900 dark:hover:bg-green-600";
const INACTIVE_OUTLINE_MODE_CLASS = "border-[#86EFAC] bg-white text-[#15803D] shadow-sm hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#166534] hover:shadow-md dark:border-green-700 dark:bg-green-950 dark:text-green-200 dark:hover:bg-green-900";

export default function ReportGeneratorPage() {
  return (
    <MembershipSessionGuard>
      <MembershipRouteGuard permission={MODULE_PERMISSIONS.reportGeneratorCreate}>
        <ReportGeneratorContent />
      </MembershipRouteGuard>
    </MembershipSessionGuard>
  );
}

function ReportGeneratorContent() {
  const { usage, refresh, usageError } = useReportUsage();
  const messagesExhausted = usage?.remaining.messages === 0;
  const reportsExhausted = usage?.remaining.reports === 0;
  const [threads, setThreads] = useState<ReportConversationThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [outlineWidth, setOutlineWidth] = useState(DEFAULT_OUTLINE_WIDTH);
  const [resizingOutline, setResizingOutline] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"history" | "outline" | null>(null);
  const [compactToolbar, setCompactToolbar] = useState(true);
  const [input, setInput] = useState("");
  const [pendingMessage, setPendingMessage] = useState("");
  const [quickStarts, setQuickStarts] = useState<ReportQuickStart[]>([]);
  const [quickStartsLoading, setQuickStartsLoading] = useState(true);
  const [drafting, setDrafting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState({ percent: 0, label: "" });
  const [progressDotCount, setProgressDotCount] = useState(1);
  const [outlineViewMode, setOutlineViewMode] = useState<OutlineViewMode>("full");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [graphDialogOpen, setGraphDialogOpen] = useState(false);
  const [graphTab, setGraphTab] = useState<ReportWorkflowKind>("outline");
  const pageRef = useRef<HTMLElement>(null);
  const centerPaneRef = useRef<HTMLDivElement>(null);
  const outlineAsideRef = useRef<HTMLElement>(null);
  const outlineWidthRef = useRef(DEFAULT_OUTLINE_WIDTH);
  const resizingOutlineRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const downloadTargetRef = useRef(0);
  const downloadDisplayedRef = useRef(0);
  const downloadProgressTimerRef = useRef<number | null>(null);
  const activeThread = threads.find((thread) => thread.id === activeThreadId);
  const messages = activeThread?.messages ?? [];
  const generalOutline = activeThread?.generalOutline ?? null;
  const purposeOutline = activeThread?.purposeOutline ?? null;
  const generalSourceMode = activeThread?.sourceMode ?? null;
  const outlineRevision = activeThread?.outlineRevision ?? null;
  const compareOutline = Boolean(outlineRevision && (purposeOutline || generalOutline));
  const previousPurposeOutline = outlineRevision?.previousPurposeOutline ?? null;
  const previousGeneralOutline = outlineRevision?.previousGeneralOutline ?? null;
  const canDownload = !reportsExhausted && messages.some((message) => message.role === "user");
  const latestGraphNodes = activeThread?.outlineGraphNodes ?? [];
  const latestDocxGraphNodes = activeThread?.docxGraphNodes ?? [];
  const failedDocxGraphNode = activeThread?.docxGraphFailedNode ?? null;
  const docxGraphError = activeThread?.docxGraphError ?? null;
  const visibleGraphNodes = graphTab === "outline" ? latestGraphNodes : latestDocxGraphNodes;

  useEffect(() => () => {
    if (downloadProgressTimerRef.current !== null) {
      window.clearInterval(downloadProgressTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (!downloading) return;
    const timer = window.setInterval(() => {
      setProgressDotCount((count) => count === 3 ? 1 : count + 1);
    }, 450);
    return () => window.clearInterval(timer);
  }, [downloading]);

  useEffect(() => {
    const pane = centerPaneRef.current;
    if (!pane) return;
    const updateToolbar = () => setCompactToolbar(pane.getBoundingClientRect().width < 600);
    updateToolbar();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateToolbar);
    observer.observe(pane);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      const savedWidth = Number(window.localStorage.getItem(OUTLINE_WIDTH_STORAGE_KEY));
      if (Number.isFinite(savedWidth) && savedWidth >= MIN_OUTLINE_WIDTH) {
        const width = Math.min(savedWidth, MAX_OUTLINE_WIDTH);
        outlineWidthRef.current = width;
        setOutlineWidth(width);
      }
    } catch {
      // The panel remains resizable when browser storage is unavailable.
    }
  }, []);

  function maxAllowedOutlineWidth() {
    const pageWidth = pageRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    return Math.max(
      MIN_OUTLINE_WIDTH,
      Math.min(MAX_OUTLINE_WIDTH, pageWidth - (historyOpen ? HISTORY_PANEL_WIDTH : 0) - MIN_CHAT_WIDTH),
    );
  }

  function updateOutlineWidth(width: number, persist = false) {
    const nextWidth = Math.max(MIN_OUTLINE_WIDTH, Math.min(Math.round(width), maxAllowedOutlineWidth()));
    outlineWidthRef.current = nextWidth;
    setOutlineWidth(nextWidth);
    if (persist) {
      try {
        window.localStorage.setItem(OUTLINE_WIDTH_STORAGE_KEY, String(nextWidth));
      } catch {
        // Keep the current width even if storage is unavailable.
      }
    }
  }

  function finishOutlineResize() {
    if (!resizingOutlineRef.current) return;
    resizingOutlineRef.current = false;
    setResizingOutline(false);
    updateOutlineWidth(outlineWidthRef.current, true);
  }

  function handleOutlinePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    resizingOutlineRef.current = true;
    setResizingOutline(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleOutlinePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!resizingOutlineRef.current) return;
    const rightEdge = outlineAsideRef.current?.getBoundingClientRect().right;
    if (rightEdge === undefined) return;
    updateOutlineWidth(rightEdge - event.clientX);
  }

  function handleOutlineResizeKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      updateOutlineWidth(outlineWidthRef.current + 20, true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      updateOutlineWidth(outlineWidthRef.current - 20, true);
    }
  }

  useEffect(() => {
    let active = true;
    const search = new URLSearchParams(window.location.search);
    const requestedThread = search.get("thread");
    const startNew = search.get("new") === "1";
    void fetchReportThreads()
      .then((items) => {
        if (!active) return;
        setThreads(items);
        const selected = startNew ? undefined : requestedThread
          ? items.find(({ id }) => id === requestedThread)
          : items[0];
        setActiveThreadId(selected?.id ?? crypto.randomUUID());
        if (requestedThread && !startNew && !selected) setError("找不到這筆報告對話紀錄");
      })
      .catch((cause) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "讀取報告對話紀錄失敗");
        setActiveThreadId(crypto.randomUUID());
      })
      .finally(() => { if (active) setThreadsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchReportQuickStarts()
      .then((items) => { if (active) setQuickStarts(items); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "快捷問題載入失敗"); })
      .finally(() => { if (active) setQuickStartsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeThreadId, messages.length, pendingMessage]);

  async function sendMessage(quickPrompt?: string) {
    const content = (quickPrompt ?? input).trim();
    if (messagesExhausted || !content || !activeThreadId || threadsLoading || drafting || downloading) return;
    setDrafting(true);
    setPendingMessage(content);
    setError("");
    setStatus("");
    try {
      const saved = await sendReportThreadMessage(activeThreadId, content);
      const thread = saved;
      setThreads((current) => [thread, ...current.filter((item) => item.id !== thread.id)]);
      setGraphTab("outline");
      if (saved.purposeOutline || saved.generalOutline) {
        setOutlineOpen(true);
        setMobilePanel("outline");
      }
      setInput("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "大綱整理失敗，請重試");
      if (quickPrompt) setInput(content);
    } finally {
      setPendingMessage("");
      setDrafting(false);
      void refresh();
    }
  }

  async function downloadReport() {
    if (!activeThread || !canDownload || drafting || downloading) return;
    setProgressDotCount(1);
    setDownloading(true);
    downloadTargetRef.current = 0;
    downloadDisplayedRef.current = 0;
    setDownloadProgress({ percent: 0, label: "開始產生報告" });
    if (downloadProgressTimerRef.current !== null) {
      window.clearInterval(downloadProgressTimerRef.current);
    }
    downloadProgressTimerRef.current = window.setInterval(() => {
      const remaining = downloadTargetRef.current - downloadDisplayedRef.current;
      if (remaining <= 0) return;
      const next = Math.min(
        downloadTargetRef.current,
        downloadDisplayedRef.current + Math.max(1, Math.ceil(remaining / 30)),
      );
      downloadDisplayedRef.current = next;
      setDownloadProgress((current) => ({ ...current, percent: next }));
    }, 80);
    setError("");
    setStatus("");
    try {
      const result = await generateReportThreadDocumentWithProgress(
        activeThread,
        (percent, label) => {
          downloadTargetRef.current = Math.max(
            downloadTargetRef.current,
            Math.max(0, Math.min(99, Math.round(percent))),
          );
          setDownloadProgress((current) => ({ ...current, label: percent >= 100 ? "準備下載 DOCX" : label }));
        },
      );
      setThreads((current) => current.map((thread) => thread.id === activeThread.id
        ? { ...thread, docxGraphNodes: result.graphNodes ?? [], docxGraphFailedNode: null, docxGraphError: null }
        : thread));
      setGraphTab("docx");
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (downloadProgressTimerRef.current !== null) {
        window.clearInterval(downloadProgressTimerRef.current);
        downloadProgressTimerRef.current = null;
      }
      downloadTargetRef.current = 100;
      downloadDisplayedRef.current = 100;
      setDownloadProgress({ percent: 100, label: "下載完成" });
      setStatus("已下載 " + result.filename);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "DOCX 產生失敗";
      setError(message);
      if (cause instanceof ReportDocumentGenerationError && cause.failedNode) {
        const failedNode = cause.failedNode;
        const graphNodes = cause.graphNodes;
        setThreads((current) => current.map((thread) => thread.id === activeThread.id
          ? {
              ...thread,
              docxGraphNodes: graphNodes,
              docxGraphFailedNode: failedNode,
              docxGraphError: message,
            }
          : thread));
        setGraphTab("docx");
        setGraphDialogOpen(true);
      }
    } finally {
      if (downloadProgressTimerRef.current !== null) {
        window.clearInterval(downloadProgressTimerRef.current);
        downloadProgressTimerRef.current = null;
      }
      setDownloading(false);
      void refresh();
    }
  }

  function startNewThread() {
    if (drafting || downloading) return;
    setMobilePanel(null);
    setActiveThreadId(crypto.randomUUID());
    setInput("");
    setError("");
    setStatus("");
  }

  function selectThread(threadId: string) {
    if (drafting || downloading) return;
    setMobilePanel(null);
    setActiveThreadId(threadId);
    setInput("");
    setError("");
    setStatus("");
  }

  async function removeThread(threadId: string) {
    if (drafting || downloading) return;
    try {
      await deleteReportThread(threadId);
      const remaining = threads.filter((thread) => thread.id !== threadId);
      setThreads(remaining);
      if (threadId === activeThreadId) {
        setActiveThreadId(remaining[0]?.id ?? crypto.randomUUID());
        setInput("");
        setStatus("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "刪除報告對話失敗");
    }
  }

  return (
    <main ref={pageRef} className={"relative flex h-full min-h-0 overflow-hidden bg-background text-foreground " + (resizingOutline ? "cursor-col-resize select-none" : "")}>
      <aside id="report-history-panel" className={`absolute inset-0 z-20 w-full flex-col border-r border-border bg-background lg:static lg:z-auto lg:flex lg:shrink-0 lg:overflow-hidden lg:bg-muted/30 lg:transition-[width] lg:duration-300 ${mobilePanel === "history" ? "flex" : "hidden"} ${historyOpen ? "lg:w-[290px]" : "lg:w-0 lg:border-r-0"}`} aria-label="歷史對話紀錄">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4">
          <div><h2 className="text-sm font-semibold">對話歷史紀錄</h2><p className="mt-1 text-xs text-muted-foreground">可切換過去的報告對話</p></div>
          <Button type="button" variant="outline" size="sm" className="lg:hidden" onClick={() => setMobilePanel(null)} aria-label="關閉歷史對話"><X className="h-4 w-4" />關閉</Button>
          <Button type="button" variant="outline" size="sm" className="hidden lg:inline-flex" onClick={() => setHistoryOpen(false)} aria-label="收合歷史對話"><ChevronLeft className="h-4 w-4" />收合</Button>
        </div>
        {error ? <div role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 lg:hidden">{error}</div> : null}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-busy={threadsLoading}>
          {threadsLoading ? [0, 1, 2].map((row) => (
            <div key={row} aria-hidden="true" className="space-y-2 rounded-lg border border-border bg-background/60 px-3 py-3">
              <Skeleton className="h-4 w-3/4 dark:bg-slate-700" />
              <Skeleton className="h-3 w-2/5 dark:bg-slate-700" />
            </div>
          )) : null}
          {!threadsLoading && threads.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">目前尚無歷史紀錄</p> : null}
          {threads.map((thread) => (
            <div key={thread.id} className={"flex items-start gap-1 rounded-lg border p-1 transition-colors " + (thread.id === activeThreadId ? "border-primary bg-background" : "border-transparent bg-background/60 hover:border-border")}>
              <button type="button" onClick={() => selectThread(thread.id)} disabled={drafting || downloading} className="min-w-0 flex-1 rounded-md px-2 py-2 text-left disabled:opacity-50" aria-current={thread.id === activeThreadId ? "true" : undefined}>
                <span className="line-clamp-2 break-words text-sm font-medium leading-5">{thread.title}</span><span className="mt-1 block text-xs text-muted-foreground">{new Date(thread.updatedAt).toLocaleString("zh-TW")}</span>
              </button>
              <button type="button" onClick={() => void removeThread(thread.id)} disabled={drafting || downloading} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50" aria-label={`刪除對話：${thread.title}`} title="刪除對話"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-3"><Button type="button" variant="outline" className="w-full" onClick={startNewThread} disabled={drafting || downloading || threadsLoading}><MessageSquarePlus className="h-4 w-4" />新對話</Button></div>
      </aside>

      <div ref={centerPaneRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button type="button" variant="outline" size={compactToolbar ? "icon" : "sm"} className={"hidden lg:inline-flex " + (historyOpen ? ACTIVE_PANEL_BUTTON_CLASS : "")} onClick={() => setHistoryOpen((open) => !open)} aria-label={historyOpen ? "收合歷史對話" : "展開歷史對話"} aria-controls="report-history-panel" aria-expanded={historyOpen} title={historyOpen ? "收合歷史對話" : "展開歷史對話"}><History className="h-4 w-4" />{compactToolbar ? null : "歷史對話"}</Button>
              <div className="min-w-0">
                <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold"><FileText className="h-5 w-5 shrink-0" /><span className="min-w-0 truncate">通用文件產生器</span></h1>
                {threadsLoading
                  ? <Skeleton className="mt-1 h-4 w-20 max-w-full dark:bg-slate-700" />
                  : <p className="mt-1 max-w-[12rem] truncate text-xs text-muted-foreground">{activeThread?.title ?? "新對話"}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2">
              <Button type="button" variant="outline" size={compactToolbar ? "icon" : "sm"} className={"lg:hidden " + (mobilePanel === "history" ? ACTIVE_PANEL_BUTTON_CLASS : "")} onClick={() => setMobilePanel("history")} aria-label="歷史紀錄" aria-controls="report-history-panel" aria-expanded={mobilePanel === "history"} title="歷史紀錄"><History className="h-4 w-4" />{compactToolbar ? null : "歷史紀錄"}</Button>
              <Button type="button" variant="outline" size={compactToolbar ? "icon" : "sm"} onClick={startNewThread} disabled={drafting || downloading || threadsLoading} aria-label="新對話" title="新對話"><MessageSquarePlus className="h-4 w-4" />{compactToolbar ? null : "新對話"}</Button>
              <Button type="button" variant="outline" size={compactToolbar ? "icon" : "sm"} className={"lg:hidden " + (mobilePanel === "outline" ? ACTIVE_PANEL_BUTTON_CLASS : "")} onClick={() => setMobilePanel("outline")} aria-label="報告大綱" aria-controls="report-outline-panel" aria-expanded={mobilePanel === "outline"} title="報告大綱"><PanelRight className="h-4 w-4" />{compactToolbar ? null : "報告大綱"}</Button>
              <Button type="button" variant="outline" size={compactToolbar ? "icon" : "sm"} className={"hidden lg:inline-flex " + (outlineOpen ? ACTIVE_PANEL_BUTTON_CLASS : "")} onClick={() => setOutlineOpen((open) => !open)} aria-label={outlineOpen ? "收合報告大綱" : "展開報告大綱"} aria-controls="report-outline-panel" aria-expanded={outlineOpen} title={outlineOpen ? "收合報告大綱" : "展開報告大綱"}><PanelRight className="h-4 w-4" />{compactToolbar ? null : "報告大綱"}</Button>
            </div>
          </div>
        </header>

        {error ? <div role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div> : null}
        {status ? <div role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{status}</div> : null}
        {threadsLoading ? <p role="status" className="sr-only">正在載入報告對話</p> : null}

        <section className="flex min-h-0 flex-1 flex-col" aria-label="報告對話視窗">

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-6" aria-live="polite" aria-busy={threadsLoading}>
              {threadsLoading ? (
                <div aria-hidden="true" className="mx-auto w-full max-w-[1050px] space-y-5">
                  <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl dark:bg-slate-700" />
                  <div className="flex gap-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-full dark:bg-slate-700" />
                    <div className="w-2/3 space-y-3 rounded-2xl border border-border p-4">
                      <Skeleton className="h-3 w-full dark:bg-slate-700" />
                      <Skeleton className="h-3 w-5/6 dark:bg-slate-700" />
                      <Skeleton className="h-3 w-1/2 dark:bg-slate-700" />
                    </div>
                  </div>
                </div>
              ) : messages.length === 0 ? (
                <div className="mx-auto flex w-full max-w-[880px] flex-col items-center gap-4 py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary"><FileText className="h-6 w-6" /></div>
                  <div><h2 className="text-lg font-semibold">開始規劃文件</h2><p className="mt-2 text-sm text-muted-foreground">描述想做的文件或直接提問。我會參考文件種類與對話內容，回答問題、追問需求，或整理可修改的大綱。</p></div>
                  <div className="mt-3 w-full"><p className="mb-3 text-sm font-medium text-muted-foreground">範例需求</p>
                    {quickStartsLoading ? <p role="status" className="sr-only">正在載入快捷問題</p> : null}
                    <div className="flex flex-wrap justify-center gap-2" aria-busy={quickStartsLoading}>
                      {quickStartsLoading
                        ? [0, 1, 2].map((item) => <Skeleton key={item} className="h-11 w-36 rounded-full dark:bg-slate-700 sm:w-44" />)
                        : quickStarts.map((item) => (
                          <Button key={item.id} type="button" variant="outline" onClick={() => void sendMessage(item.prompt)} disabled={messagesExhausted || drafting || downloading || threadsLoading} className="h-auto max-w-[280px] whitespace-normal rounded-full px-4 py-3 text-left text-xs leading-5">{item.label}：{item.prompt}</Button>
                        ))}
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="mx-auto w-full max-w-[1050px] space-y-4">
              {messages.map((message, index) => (
                <div key={index} className={"flex " + (message.role === "user" ? "justify-end" : "justify-start")}>
                  {message.role === "assistant" ? <div className="mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold">AI</div> : null}
                  <div className={"max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 " + (message.role === "user" ? "bg-secondary text-secondary-foreground" : "text-foreground")}>{message.content}</div>
                </div>
              ))}
              {pendingMessage ? (
                <>
                  <div className="flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-secondary px-4 py-3 text-sm leading-6 text-secondary-foreground">{pendingMessage}</div></div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold">AI</div><Loader2 className="h-4 w-4 animate-spin" />正在理解問題…</div>
                </>
              ) : null}
              <div ref={chatEndRef} />
              </div>
            </div>

            <div className="border-t border-border bg-background px-4 py-4">
              <div className="mx-auto mb-2 flex max-w-[1050px] flex-wrap items-center justify-between gap-1 text-xs text-slate-600" role="status">
                {usageError ? <button type="button" className="text-rose-700 underline" onClick={() => void refresh()}>{usageError} 重試</button> : usage ? (
                  <span className={messagesExhausted || reportsExhausted ? "font-semibold text-amber-800" : ""}>
                    {planLabels[usage.plan]} · 今日剩餘對話 {usage.remaining.messages.toLocaleString()} 次、報告 {usage.remaining.reports.toLocaleString()} 次
                    {messagesExhausted && "（對話已用完，午夜重設）"}
                  </span>
                ) : "讀取今日額度中…"}
                <Link className="font-semibold text-blue-700 hover:underline" href="/pricing">查看方案</Link>
              </div>
              <div className="mx-auto w-full max-w-[1050px] rounded-lg border border-input bg-secondary p-2">
              <label htmlFor="report-message" className="sr-only">輸入文件需求、問題或補充資料</label>
              <textarea
                id="report-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void sendMessage(); } }}
                maxLength={4000}
                rows={2}
                disabled={drafting || downloading || threadsLoading}
                placeholder="例如：我想做四天三夜的旅遊規劃，預算一萬八，偏好博物館與步行…"
                className="max-h-[160px] min-h-14 w-full resize-y border-0 bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50"
              />
              <div className="flex items-center justify-between gap-3 px-2 pb-1">
                <span className="text-xs text-muted-foreground">Enter 傳送 · Shift + Enter 換行</span>
                <Button type="button" onClick={() => void sendMessage()} disabled={messagesExhausted || !input.trim() || drafting || downloading || threadsLoading} size="sm">
                  {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}傳送
                </Button>
              </div>
              </div>
            </div>
        </section>
      </div>

      <aside
        id="report-outline-panel"
        ref={outlineAsideRef}
        style={{ "--report-outline-width": `${outlineWidth}px` } as CSSProperties}
        className={`absolute inset-0 z-20 w-full flex-col border-l border-border bg-background lg:relative lg:inset-auto lg:z-auto lg:flex lg:shrink-0 lg:overflow-hidden lg:bg-muted/20 lg:duration-300 ${resizingOutline ? "lg:transition-none" : "lg:transition-[width]"} ${mobilePanel === "outline" ? "flex" : "hidden"} ${outlineOpen ? `lg:w-[var(--report-outline-width)] ${historyOpen ? "lg:max-w-[calc(100%_-_650px)]" : "lg:max-w-[calc(100%_-_360px)]"}` : "lg:w-0 lg:border-l-0"}`}
        aria-label="報告大綱與下載設定"
      >
        {outlineOpen ? (
          <div
            role="separator"
            aria-label="調整報告大綱寬度"
            title="拖曳調整報告大綱寬度，或使用左右方向鍵"
            aria-orientation="vertical"
            aria-valuemin={MIN_OUTLINE_WIDTH}
            aria-valuemax={MAX_OUTLINE_WIDTH}
            aria-valuenow={outlineWidth}
            tabIndex={0}
            onPointerDown={handleOutlinePointerDown}
            onPointerMove={handleOutlinePointerMove}
            onPointerUp={finishOutlineResize}
            onPointerCancel={finishOutlineResize}
            onLostPointerCapture={finishOutlineResize}
            onKeyDown={handleOutlineResizeKeyDown}
            className="group absolute inset-y-0 left-0 z-10 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none lg:flex"
          >
            <span className="h-12 w-1 rounded-full bg-border group-hover:bg-muted-foreground group-focus-visible:bg-primary" />
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4">
          <div><h2 className="text-sm font-semibold">報告大綱</h2><p className="mt-1 text-xs text-muted-foreground"><span className="lg:hidden">檢視規劃並確認下載</span><span className="hidden lg:inline">拖曳左緣調整寬度</span></p></div>
          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => setGraphDialogOpen(true)} aria-label="檢視產大綱與下載 DOCX 工作流程" title="檢視工作流程圖"><GitBranch className="h-4 w-4" /></Button>
            <Button type="button" variant="outline" size="sm" className="lg:hidden" onClick={() => setMobilePanel(null)} aria-label="關閉報告大綱"><X className="h-4 w-4" />關閉</Button>
            <Button type="button" variant="outline" size="sm" className="hidden lg:inline-flex" onClick={() => setOutlineOpen(false)} aria-label="收合報告大綱"><ChevronRight className="h-4 w-4" />收合</Button>
          </div>
        </div>
        {error ? <div role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 lg:hidden">{error}</div> : null}
        {status ? <div role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 lg:hidden">{status}</div> : null}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            <section className="rounded-lg border border-border bg-background p-4" aria-busy={threadsLoading}>
              <div className="flex items-center gap-2"><Sparkles className="h-5 w-5" /><h2 className="font-semibold">大綱預覽</h2>{pendingMessage ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" /> : null}</div>
              <p className="mt-1 text-xs text-muted-foreground">先確認文件用途，再整理成一份可修改的大綱。</p>
              <div role="group" aria-label="大綱預覽顯示方式" className="mt-2 grid w-full min-w-0 grid-cols-3 gap-1.5">
                {([
                  ["latest", "一般檢視"],
                  ["changes", "檢視最新改動"],
                  ["full", "檢視完整修訂"],
                ] as const).map(([mode, label]) => <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-pressed={outlineViewMode === mode}
                  onClick={() => setOutlineViewMode(mode)}
                  className={`h-auto min-h-10 w-full min-w-0 gap-1 whitespace-normal rounded-lg border-2 px-1.5 py-1.5 text-center text-xs font-semibold leading-tight transition-all hover:-translate-y-0.5 active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[#15803D] [&_svg]:size-3.5 ${outlineViewMode === mode ? ACTIVE_OUTLINE_MODE_CLASS : INACTIVE_OUTLINE_MODE_CLASS}`}
                >{mode === "latest" ? <Eye aria-hidden="true" /> : mode === "changes" ? <Sparkles aria-hidden="true" /> : <History aria-hidden="true" />}{label}</Button>)}
              </div>
              {compareOutline && outlineViewMode !== "latest" ? <div className="mt-2 flex flex-wrap gap-1.5 text-xs" aria-label="大綱變更顏色說明">
                <span className="rounded px-1.5 py-0.5" style={OUTLINE_CHANGE_COLORS.added}>新增</span>
                {outlineViewMode === "full" ? <span className="rounded px-1.5 py-0.5" style={OUTLINE_CHANGE_COLORS.deleted}>刪除</span> : null}
                <span className="rounded px-1.5 py-0.5" style={OUTLINE_CHANGE_COLORS.unchanged}>未變更</span>
              </div> : null}
              {outlineViewMode === "changes" ? <p className="mt-2 text-xs text-muted-foreground">顯示最新版大綱；新增文字標綠，其餘文字維持灰色。</p> : null}
              {activeThread?.pendingClarification ? <div className="mt-4 rounded-lg border p-3 text-sm" style={{ ...OUTLINE_CHANGE_COLORS.modified, borderColor: OUTLINE_CHANGE_COLORS.modified.color }}><p className="font-medium">需要確認：{activeThread.pendingClarification.missingDecision}</p><p className="mt-1">{activeThread.pendingClarification.question}</p></div> : null}
              {(purposeOutline || generalOutline) && generalSourceMode === "default_json" ? <p className="mt-2 text-xs text-muted-foreground">下載時會先比對測試資料與大綱；相符才引用 JSON，否則由 AI 依大綱撰寫。</p> : null}
              {threadsLoading ? (
                <div aria-hidden="true" className="mt-4 space-y-3 rounded-lg border border-border p-4">
                  <Skeleton className="h-4 w-3/4 dark:bg-slate-700" />
                  <Skeleton className="ml-3 h-3 w-2/3 dark:bg-slate-700" />
                  <Skeleton className="ml-3 h-3 w-1/2 dark:bg-slate-700" />
                </div>
              ) : (
                <OutlinePreview purposeOutline={purposeOutline} generalOutline={generalOutline} previousPurposeOutline={previousPurposeOutline} previousGeneralOutline={previousGeneralOutline} compare={compareOutline} mode={outlineViewMode} />
              )}
            </section>

            <section className="rounded-lg border border-border bg-background p-4">
              <h2 className="font-semibold">下載目前版本</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {generalSourceMode === "user_data"
                  ? "依目前大綱與使用者資料匯出；資料不足的章節會標示為待補。"
                  : "有大綱時先比對測試案例的標題與描述；相符才引用 JSON，否則由 AI 依大綱撰寫。尚無大綱時匯出規劃進度。"}
              </p>
            </section>
        </div>
        <footer className="shrink-0 space-y-3 border-t border-border bg-background p-4">
          {downloading || (downloadProgress.percent === 100 && Boolean(status)) ? (
            <div className="space-y-2 rounded-lg border border-border bg-secondary p-3" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-muted-foreground">
                  {downloadProgress.label}
                  {downloading ? <span aria-hidden="true" className="inline-block w-[1.5em] text-left">{".".repeat(progressDotCount)}</span> : null}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{downloadProgress.percent}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="報告產生進度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={downloadProgress.percent}
                aria-valuetext={downloadProgress.label}
                className="h-2 overflow-hidden rounded-full bg-border"
              >
                <div className={`h-full rounded-full bg-primary ${downloadProgress.percent === 100 ? "" : "transition-[width] duration-75"}`} style={{ width: `${downloadProgress.percent}%` }} />
              </div>
            </div>
          ) : null}
          {usage && <div className="mb-2 text-center text-xs text-slate-600">
            {reportsExhausted
              ? <Link href="/pricing" className="font-semibold text-amber-800 underline">今日報告已用完，午夜重設 · 查看方案</Link>
              : `每次成功產生扣 1 次，今日還可產生 ${usage.remaining.reports.toLocaleString()} 次`}
          </div>}
          <Button type="button" onClick={() => void downloadReport()} disabled={!canDownload || drafting || downloading} className="h-auto w-full py-3">
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{downloading ? "DOCX 產生中…" : "下載目前版本 DOCX"}
          </Button>
        </footer>
      </aside>
      <Dialog open={graphDialogOpen} onOpenChange={setGraphDialogOpen}>
        <DialogContent className="flex h-[88vh] w-[96vw] max-w-[1200px] flex-col gap-3 overflow-hidden p-4 sm:max-w-[1200px]">
          <DialogHeader>
            <DialogTitle>工作流程圖</DialogTitle>
            <DialogDescription>菱形是分流判斷，連線上的標籤是可能的輸出。綠色代表實際走過的路線，紅色代表失敗停住的節點，灰色代表未經過的分支。子流程的完整順序可在下方展開。</DialogDescription>
          </DialogHeader>
          <div role="tablist" aria-label="工作流程階段" className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
            {([[
              "outline", "產大綱",
            ], [
              "docx", "下載 DOCX",
            ]] as const).map(([kind, label]) => <button
              key={kind}
              id={`report-workflow-tab-${kind}`}
              type="button"
              role="tab"
              aria-selected={graphTab === kind}
              onClick={() => setGraphTab(kind)}
              className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${graphTab === kind ? "bg-emerald-700 text-white shadow-sm" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
            >{label}</button>)}
          </div>
          {visibleGraphNodes.length === 0 ? <p className="text-sm text-muted-foreground">{graphTab === "outline" ? "此對話尚無產大綱的執行紀錄。" : "此對話尚未下載 DOCX。"}下方仍顯示完整工作流程。</p> : null}
          {graphTab === "docx" && docxGraphError ? <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">下載停在 {failedDocxGraphNode ?? "未知節點"}：{docxGraphError}</p> : null}
          <div role="tabpanel" aria-labelledby={`report-workflow-tab-${graphTab}`} className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-background">
            <ReportWorkflowGraph key={graphTab} kind={graphTab} executedNodes={visibleGraphNodes} failedNode={graphTab === "docx" ? failedDocxGraphNode : null} />
          </div>
          <details className="max-h-36 overflow-y-auto rounded-lg border border-border px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">實際執行順序（{visibleGraphNodes.length} 個節點）</summary>
            {visibleGraphNodes.length > 0 ? <ol className="mt-2 space-y-1 pl-5 text-xs text-muted-foreground">
              {visibleGraphNodes.map((node, index) => <li key={`${node}-${index}`} className="list-decimal break-all">{node}</li>)}
            </ol> : <p className="mt-2 text-xs text-muted-foreground">尚無執行紀錄。</p>}
          </details>
        </DialogContent>
      </Dialog>
    </main>
  );
}
