import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getSession } from "@/lib/auth";
import { apiFetch, type Ride, type TenantResponse } from "@/lib/api";
import { RideCard } from "@/components/rides/RideCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "My Rides" };

export default async function SupportTeamPage() {
  const [user, session] = await Promise.all([getCurrentUser(), getSession()]);
  if (!user || !session) redirect("/login");

  const [ridesResponse, tenant] = await Promise.all([
    apiFetch<Ride[] | { data?: Ride[] }>("/rides", session).catch(() => null),
    apiFetch<TenantResponse>("/tenant", session).catch(() => null),
  ]);
  // The API scopes support users to their own rides; filter defensively when
  // the association list is present on the response.
  const rides = Array.isArray(ridesResponse)
    ? ridesResponse
    : (ridesResponse?.data ?? []);
  const myRides = rides.filter((ride) =>
    !Array.isArray(ride.support_users) || ride.support_users.some((u) => u.id === user.id));
  const canCreate = tenant?.settings?.allow_support_team_ride_submission === true;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Rides</h1>
          <p className="mt-1 text-sm text-ink-500">Rides you submitted for dispatch review.</p>
        </div>
        {canCreate ? (
          <Link href="/rides/new">
            <Button variant="accent">Submit a Ride</Button>
          </Link>
        ) : (
          <div className="flex flex-col items-start gap-1">
            <Button variant="ghost" disabled aria-describedby="ride-submission-disabled">
              Submit a Ride
            </Button>
            <p id="ride-submission-disabled" className="text-xs text-ink-500">
              Submission is off. Ask a supervisor or admin to enable it in Agency settings.
            </p>
          </div>
        )}
      </div>

      {myRides.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No rides yet"
            body="Rides you submit will appear here while dispatch reviews them."
            {...(canCreate ? { actionHref: "/rides/new", actionLabel: "Submit a Ride" } : {})}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {myRides.map((ride) => (
            <RideCard
              key={ride.id}
              ride={ride}
              href={`/rides/${ride.id}/assign`}
              timeZone={session.timezone}
              hideActions
            />
          ))}
        </div>
      )}
    </div>
  );
}
