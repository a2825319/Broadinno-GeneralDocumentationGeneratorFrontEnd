"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { ExpertKnowledgeForm } from "@/components/expert-knowledge/ExpertKnowledgeForm";
import { MembershipRouteGuard } from "@/components/membership/authorization";
import { MODULE_PERMISSIONS } from "@/data/modulePermissions";

function ExpertKnowledgeEdit() {
  const entryId = useSearchParams().get("entryId") ?? "";

  return (
    <MembershipRouteGuard permission={MODULE_PERMISSIONS.creditAiExpertKnowledgeEdit}>
      <ExpertKnowledgeForm entryId={entryId} />
    </MembershipRouteGuard>
  );
}

export default function EditExpertKnowledgePage() {
  return (
    <Suspense fallback={null}>
      <ExpertKnowledgeEdit />
    </Suspense>
  );
}
