"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { PageLoadingSkeleton } from "@/components/ui/skeleton";
import {
  clearAuthTokens,
  fetchCurrentMembershipUser,
  getMembershipAccessToken,
} from "@/services/api/membershipAuthApi";

export default function MembershipSessionGuard({
  children,
  fallback = <PageLoadingSkeleton />,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function verifySession() {
      const returnPath = `${pathname}${window.location.search}${window.location.hash}`;
      const token = getMembershipAccessToken();
      if (!token) {
        router.replace(`/login?next=${encodeURIComponent(returnPath)}`);
        return;
      }

      try {
        await fetchCurrentMembershipUser();
        if (mounted) setIsAuthChecking(false);
      } catch {
        clearAuthTokens();
        router.replace(`/login?next=${encodeURIComponent(returnPath)}`);
      }
    }

    void verifySession();
    return () => {
      mounted = false;
    };
  }, [pathname, router]);

  return <>{isAuthChecking ? fallback : children}</>;
}
