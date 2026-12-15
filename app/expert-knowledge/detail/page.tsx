"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { ExpertKnowledgeForm } from "@/components/expert-knowledge/ExpertKnowledgeForm";
import { MembershipRouteGuard } from "@/components/membership/authorization";
import { MODULE_PERMISSIONS } from "@/data/modulePermissions";

function ExpertKnowledgeDetail() {
  const entryId = useSearchParams().get("entryId") ?? "";

  return (
    <MembershipRouteGuard permission={MODULE_PERMISSIONS.creditAiExpertKnowledgeView}>
      <ExpertKnowledgeForm entryId={entryId} readOnly />
    </MembershipRouteGuard>
  );
}

export default function ExpertKnowledgeDetailPage() {
  return (
    <Suspense fallback={null}>
      <ExpertKnowledgeDetail />
    </Suspense>
  );
}
