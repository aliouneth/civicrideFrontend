import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { apiFetch, type CursorPage, type TenantResponse, type Vehicle } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { FleetManager } from "./_components/FleetManager";

export const metadata = { title: "Fleet" } satisfies Metadata;

export const dynamic = "force-dynamic";

export default async function FleetPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const tenant = await apiFetch<TenantResponse>("/tenant", session).catch(() => null);
  if (tenant?.settings?.agency_owns_fleet !== true) {
    redirect("/dashboard");
  }

  let vehicles: Vehicle[] = [];
  let error: string | null = null;
  try {
    const page = await apiFetch<CursorPage<Vehicle>>("/vehicles", session);
    vehicles = page.data ?? [];
  } catch (e) {
    error = e instanceof Error ? e.message : "Could not load fleet vehicles.";
  }

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm font-semibold text-brand-700">Agency</p>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Fleet</h1>
        <p className="mt-1 text-sm text-ink-500">
          Manage the vehicles your agency owns, then assign one to each driver on their edit page.
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-line bg-bad-bg px-4 py-3 text-sm font-medium text-bad-fg">
          {error}
        </p>
      )}

      <FleetManager vehicles={vehicles} />
    </div>
  );
}
