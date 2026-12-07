import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { apiFetch, type TenantResponse, type Vehicle } from "@/lib/api";
import AccountEditForm from "./AccountEditForm";

export const metadata: Metadata = { title: "Edit Account" };

export default async function AccountEditPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [me, tenant] = await Promise.all([
    apiFetch<{
      name: string;
      email: string;
      phone: string | null;
      driver_profile: {
        license_number: string;
        license_expiry: string;
        vehicle_make: string;
        vehicle_model: string;
        vehicle_year: number;
        vehicle_color: string;
        vehicle_plate: string;
        default_vehicle?: Vehicle | null;
      } | null;
    }>("/auth/me", session).catch(() => null),
    apiFetch<TenantResponse>("/tenant", session).catch(() => null),
  ]);

  if (!me) redirect("/login");

  return (
    <AccountEditForm
      initialData={me}
      agencyOwnsFleet={tenant?.settings?.agency_owns_fleet === true}
    />
  );
}
