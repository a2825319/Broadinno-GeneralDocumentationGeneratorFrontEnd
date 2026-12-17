"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getMembershipAccessToken, getStoredAuthUser, type AuthUser } from "@/services/api/membershipAuthApi";
import { fetchWorkspace, type Workspace } from "@/services/api/workspaceApi";

type WorkspaceState = {
  user: AuthUser | null;
  data: Workspace | null;
  isLoading: boolean;
  hasError: boolean;
};

const initialState: WorkspaceState = { user: null, data: null, isLoading: true, hasError: false };
const WorkspaceContext = createContext({ ...initialState, reload: () => {} });

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState(initialState);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    if (!getMembershipAccessToken()) {
      setState({ ...initialState, isLoading: false });
      return;
    }

    const user = getStoredAuthUser();
    const controller = new AbortController();
    setState((previous) => ({
      ...initialState,
      user,
      data: previous.user?.id === user?.id ? previous.data : null,
    }));
    fetchWorkspace({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ user, data, isLoading: false, hasError: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ user, data: null, isLoading: false, hasError: true });
        }
      });

    return () => controller.abort();
  }, [pathname, request]);

  return (
    <WorkspaceContext.Provider value={{ ...state, reload: () => setRequest((current) => current + 1) }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
