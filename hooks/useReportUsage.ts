"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getMembershipAccessToken } from "@/services/api/membershipAuthApi";
import {
  fetchReportPlans,
  fetchReportUsage,
  type ReportPlans,
  type ReportUsage,
} from "@/services/api/reportGeneratorApi";

export const planLabels = {
  FREE: "FREE 會員",
  PAID: "付費會員",
};

export function useReportUsage() {
  const [details, setDetails] = useState<ReportPlans | ReportUsage | null>(null);
  const usage = details && "plan" in details ? details : null;
  const [usageError, setUsageError] = useState("");
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = getMembershipAccessToken()
        ? await fetchReportUsage()
        : await fetchReportPlans();
      if (latest.current !== request) return;
      setDetails(data);
      setUsageError("");
    } catch (error) {
      if (latest.current === request) {
        setDetails(null);
        setUsageError(error instanceof Error ? error.message : "額度讀取失敗");
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      latest.current++;
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!usage) return;
    const untilMidnight = Date.parse(usage.resetsAt) - Date.now();
    // If the device clock is ahead, avoid retrying every second.
    const resetIn = untilMidnight > 0 ? untilMidnight + 500 : 60_000;
    const timer = window.setTimeout(refresh, resetIn);
    return () => window.clearTimeout(timer);
  }, [usage, refresh]);

  return { plans: details?.plans, usage, usageError, refresh };
}
