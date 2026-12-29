import { usePathname, useSearchParams } from "next/navigation";
import { Bot, Database, Library } from "lucide-react";

import { useWorkspace } from "@/hooks/useWorkspace";

export function useSiteNavigation() {
  const { user, data, isLoading } = useWorkspace();
  const features = user ? data?.features : undefined;
  const applications = [
    { visible: features?.chat, href: "/chatbot", label: "授信 AI 助理", Icon: Bot },
    { visible: features?.expertKnowledge, href: "/expert-knowledge", label: "專家知識庫", Icon: Library },
    { visible: features?.warehouse, href: "/external-knowledge", label: "資料倉儲", Icon: Database },
  ].filter(({ visible }) => visible);
  return { user, features, applications, isLoading };
}

export function useGuestLinks() {
  const pathname = usePathname();
  const query = useSearchParams();
  const authPage = /^\/(login|register|forgot-password|reset-password|verify-email)(\/|$)/.test(pathname);
  const next = authPage ? query.get("next") : pathname;
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  return {
    login: "/login" + suffix,
    register: "/register" + suffix,
  };
}
