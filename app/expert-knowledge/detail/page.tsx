"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { ExpertKnowledgeForm } from "@/components/expert-knowledge/ExpertKnowledgeForm";
import { MembershipRouteGuard } from "@/components/membership/authorization";
import { PageLoadingSkeleton } from "@/components/ui/skeleton";
import { MODULE_PERMISSIONS } from "@/data/modulePermissions";

function ExpertKnowledgeDetail() {
  const entryId = useSearchParams().get("entryId") ?? "";

  return (
    <MembershipRouteGuard permission={MODULE_PERMISSIONS.creditAiExpertKnowledgeView}>
      <ExpertKnowledgeForm key={entryId} entryId={entryId} readOnly />
    </MembershipRouteGuard>
  );
}

export default function ExpertKnowledgeDetailPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <ExpertKnowledgeDetail />
    </Suspense>
  );
}
