import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { apiFetch, type TenantResponse } from "@/lib/api";
import { ReportsPanel } from "./_components/ReportsPanel";
import { DriverRideReport } from "@/components/reports/DriverRideReport";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const session = await getSession();
  const timeZone = session?.timezone ?? "UTC";
  let agency = "";
  if (session) {
    try {
      const tenant = await apiFetch<TenantResponse>("/tenant", session);
      agency = tenant.name ?? "";
    } catch {}
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className="mt-1 text-sm text-ink-500">Daily/weekly/monthly logs, driver performance, tenant metrics.</p>
      <div className="mt-4"><ReportsPanel timeZone={timeZone} /></div>

      <h2 className="mt-8 text-lg font-semibold">Driver monthly rides</h2>
      <p className="mt-1 text-sm text-ink-500">
        Pick a driver and month to see every ride they ran, with totals and which trips they have attested.
      </p>
      <div className="mt-3"><DriverRideReport mode="any" timeZone={timeZone} agency={agency} /></div>
    </div>
  );
}
