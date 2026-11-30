import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LiveDriverLocations } from "@/components/rides/LiveDriverLocations";

export const metadata: Metadata = { title: "Active Rides" };

export default async function ActiveRidesPage(): Promise<React.JSX.Element> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // This live board is dispatch-only; Support Team has its own submission page.
  if (user.role.name === "support_team") redirect("/support-team");

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold">Active Rides</h1>
      <p className="mt-1 text-sm text-ink-500">
        Drivers currently on a ride, with live trip status and last reported location.
      </p>
      <div className="mt-4">
        <LiveDriverLocations />
      </div>
    </div>
  );
}
