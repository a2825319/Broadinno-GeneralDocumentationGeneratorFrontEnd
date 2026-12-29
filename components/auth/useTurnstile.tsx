"use client";

import { useEffect, useRef, useState } from "react";
import {
  fetchTurnstileSiteKey,
  MembershipApiError,
} from "@/services/api/membershipAuthApi";

type Action = "login" | "register";
type Turnstile = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      action: Action;
      size: "compact" | "flexible";
      theme: "light";
      retry: "never";
      "response-field": false;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "timeout-callback": () => void;
      "error-callback": () => boolean;
    },
  ) => string;
  remove: (id: string) => void;
  reset: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

// Share one official script across client-side navigation and React strict mode.
let loading: Promise<Turnstile> | undefined;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const timer = window.setTimeout(fail, 15000);
    function fail() {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("Turnstile unavailable"));
    }
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function useTurnstile(action: Action) {
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<{ api: Turnstile; id: string } | null>(null);
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const host = container.current!;
    const controller = new AbortController();
    const { signal } = controller;
    let observer: ResizeObserver | undefined;
    setPending(true);
    setMessage("");
    function fail(text: string) {
      if (signal.aborted) return;
      setToken("");
      setPending(false);
      setMessage(text);
    }
    function remove() {
      if (active.current) active.current.api.remove(active.current.id);
      active.current = null;
    }
    async function start() {
      const [sitekey, api] = await Promise.all([
        fetchTurnstileSiteKey(signal),
        loadTurnstile(),
      ]);
      if (signal.aborted) return;
      let compact: boolean | undefined;
      function render() {
        const width = host.clientWidth;
        const nextCompact = width < 300;
        if (signal.aborted || !width || compact === nextCompact) return;
        compact = nextCompact;
        remove();
        setToken("");
        setPending(false);
        const id = api.render(host, {
          sitekey,
          action,
          theme: "light",
          size: compact ? "compact" : "flexible",
          retry: "never",
          "response-field": false,
          callback: (value) => {
            if (!signal.aborted) {
              setToken(value);
              setMessage("");
            }
          },
          "expired-callback": () => {
            if (!signal.aborted) setToken("");
          },
          "timeout-callback": () => {
            if (!signal.aborted) setToken("");
          },
          "error-callback": () => {
            fail("人機驗證失敗，請重試。");
            return true;
          },
        });
        active.current = { api, id };
      }
      render();
      observer = new ResizeObserver(render);
      observer.observe(host);
    }
    start().catch((err) =>
      fail(
        err instanceof MembershipApiError
          ? err.message
          : "無法載入人機驗證，請檢查網路或瀏覽器設定。",
      ),
    );
    return () => {
      controller.abort();
      observer?.disconnect();
      remove();
    };
  }, [action, attempt]);

  function reset() {
    setToken("");
    if (active.current) active.current.api.reset(active.current.id);
  }

  const widget = (
    <div
      className="min-h-[65px] min-w-0 text-sm"
      aria-label="人機驗證"
      role="group"
    >
      {pending && (
        <div role="status" className="pt-5 text-slate-500">
          正在載入人機驗證…
        </div>
      )}
      <div ref={container} className="flex justify-center" />
      {message && (
        <div role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">
          {message}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            重新驗證
          </button>
        </div>
      )}
    </div>
  );
  return { token, reset, widget };
}
