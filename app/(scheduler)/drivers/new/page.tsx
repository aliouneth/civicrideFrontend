import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getSession } from "@/lib/auth";
import { apiFetch, type TenantResponse } from "@/lib/api";
import { AddDriverForm } from "./_components/AddDriverForm";

export const metadata = { title: "Add Driver" } satisfies Metadata;

export const dynamic = "force-dynamic";

export default async function NewDriverPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["supervisor", "admin", "scheduler"].includes(user.role.name)) redirect("/drivers");

  const session = await getSession();
  let agencyOwnsFleet = false;
  if (session) {
    try {
      const tenant = await apiFetch<TenantResponse>("/tenant", session);
      agencyOwnsFleet = tenant.settings?.agency_owns_fleet === true;
    } catch {
      // Non-fatal: the form still works without the fleet hint.
    }
  }

  return (
    <div>
      <div className="mb-5">
        <Link
          href="/drivers"
          className="text-sm font-semibold text-brand-700 hover:underline"
        >
          ← Drivers
        </Link>
        <p className="mt-2 text-sm font-semibold text-brand-700">Agency</p>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Add driver</h1>
        <p className="mt-1 text-sm text-ink-500">
          Create the driver&apos;s login. You&apos;ll get a one-time password to hand over.
        </p>
      </div>

      <AddDriverForm agencyOwnsFleet={agencyOwnsFleet} />
    </div>
  );
}
