import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { apiFetch, type TenantResponse } from "@/lib/api";
import { DriverRideReport } from "@/components/reports/DriverRideReport";
import { RequireApproved } from "../../_components/RequireApproved";

export const metadata: Metadata = { title: "Reports" };

async function DriverReportsPageContent() {
  const session = await getSession();
  if (!session) redirect("/login");

  let agency = session.tenant;
  try {
    const tenant = await apiFetch<TenantResponse>("/tenant", session);
    if (tenant.name) agency = tenant.name;
  } catch {}

  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className="mt-1 text-sm text-ink-500">
        Review and print your monthly ride record — trips, mileage, fares, and attestations.
      </p>
      <div className="mt-4">
        <DriverRideReport mode="self" timeZone={session.timezone} agency={agency} />
      </div>
    </div>
  );
}

export default function DriverReportsPage() {
  return (
    <RequireApproved>
      <DriverReportsPageContent />
    </RequireApproved>
  );
}