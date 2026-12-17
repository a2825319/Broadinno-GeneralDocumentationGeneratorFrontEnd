import { BACKEND_API_PATHS, fetchBackendApi } from "@/utils/api";

export type WorkspaceItem = {
  id: string;
  title: string;
  kind: "chat" | "report";
  updatedAt: string;
};

export type Workspace = {
  features: {
    chat: boolean;
    reports: boolean;
    reportHistory: boolean;
    administrationPath: string | null;
    expertKnowledge: boolean;
    warehouse: boolean;
  };
  roleNames: string[];
  recentWork: WorkspaceItem[];
  hasMore: boolean;
};

export async function fetchWorkspace({
  limit = 3,
  offset = 0,
  signal,
}: { limit?: number; offset?: number; signal?: AbortSignal } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const response = await fetchBackendApi(`${BACKEND_API_PATHS.workspace}?${query}`, {
    cache: "no-store",
    signal,
  });
  const body = await response.json() as {
    success: boolean;
    data: Workspace | null;
    error?: { message?: string };
  };
  if (!response.ok || !body.success || !body.data) {
    throw new Error(body.error?.message ?? "無法載入工作台");
  }
  return body.data;
}
