import { MembershipRouteGuard } from "@/components/membership/authorization";
import ReportUsagePanel from "@/components/membership/ReportUsagePanel";
import { MODULE_PERMISSIONS } from "@/data/modulePermissions";

export default function MembershipReportUsagePage() {
  return (
    <MembershipRouteGuard permission={MODULE_PERMISSIONS.membershipRead}>
      <main className="h-full overflow-y-auto bg-[#f8fcff]">
        <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 lg:px-8">
          <ReportUsagePanel />
        </div>
      </main>
    </MembershipRouteGuard>
  );
}
