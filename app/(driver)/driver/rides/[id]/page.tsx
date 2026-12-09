import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { apiFetch, type Ride, type RideEvent, vehicleLabel } from "@/lib/api";
import { formatDateTime, formatMoney, navigationUrl } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { ExecutionControls } from "./_components/ExecutionControls";

export const metadata: Metadata = { title: "Ride" };

// Separate, clickable addresses: the whole line opens navigation to that stop.
function AddressLine({
  label,
  address,
  className = "",
}: {
  label: string;
  address: string;
  className?: string;
}) {
  const url = address ? navigationUrl(address) : null;

  return (
    <div className={`flex gap-2 ${className}`}>
      <dt className="w-16 shrink-0 font-semibold text-ink-500">{label}</dt>
      <dd>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-brand-700 underline decoration-brand-300 decoration-2 underline-offset-2 hover:decoration-brand-600"
          >
            {address} <span aria-hidden="true">↗</span>
          </a>
        ) : (
          address
        )}
      </dd>
    </div>
  );
}

// Driver execution UI: start → pickup → transport → at destination → end, one action per state.
// The backend also refuses a driver starting a ride not scheduled today.
function isScheduledToday(iso: string, timeZone: string): boolean {
  const day = (value: Date) => new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(value);

  return day(new Date(iso)) === day(new Date());
}

export default async function DriverRidePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { id } = await params;

  const ride = await apiFetch<Ride & { events: RideEvent[] }>(`/rides/${id}`, session).catch(() => null);
  if (!ride) notFound();

  // Same-day rides: surface the pickup time big, drop the date entirely.
  const pickupTime = new Intl.DateTimeFormat("en-US", {
    timeZone: session.timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ride.scheduled_pickup_at));

  // A split return leg is offered as part of the cancel dialog while it is still active.
  const returnRide = ride.return_ride && !["completed", "cancelled"].includes(ride.return_ride.status.code)
    ? {
        id: ride.return_ride.id,
        statusLabel: ride.return_ride.status.label,
        when: formatDateTime(ride.return_ride.scheduled_pickup_at, session.timezone),
      }
    : undefined;

  return (
    <div>
      {/* No page title: the rider, pickup time, and addresses carry the screen. */}
      <h1 className="sr-only">Ride #{ride.id}</h1>

      {ride.trip_type === "roundtrip" && ride.return_pickup_at && (
        <p role="note" className="tnum mt-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
          ⇄ Round trip — you bring the passenger back at {formatDateTime(ride.return_pickup_at, session.timezone)}
          {ride.return_ride_id ? (
            <> (as <Link href={`/driver/rides/${ride.return_ride_id}`} className="underline">ride #{ride.return_ride_id}</Link>)</>
          ) : " under this ride"}.
        </p>
      )}
      {ride.outbound_ride && (
        <p role="note" className="mt-3 rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink-500">
          ↩ This is the return leg of ride #{ride.outbound_ride.id}.
        </p>
      )}

      <Card className="mt-4">
        <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-lg font-semibold">
          <a href={`tel:${ride.passenger_info.phone}`} className="block truncate underline">{ride.passenger_info.name}</a>
          {(ride.passenger_info.additional_riders ?? 0) > 0 && (
            <span className="text-sm font-medium text-ink-500">+{ride.passenger_info.additional_riders} additional rider{ride.passenger_info.additional_riders === 1 ? "" : "s"}</span>
          )}
        </p>
        <p className="tnum shrink-0 text-4xl font-bold tracking-tight text-ink-900">{pickupTime}</p>
      </div>
      <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
        <div className="divide-y divide-line">
            <AddressLine label="Pickup" address={ride.pickup_address} className="py-2.5" />
            <AddressLine label="Drop-off" address={ride.dropoff_address} className="py-2.5" />
        </div>
        {ride.passenger_info.destination_phone && (
          <div className="flex gap-2"><dt className="w-16 shrink-0 font-semibold text-ink-500">Dest. phone</dt><dd><a href={`tel:${ride.passenger_info.destination_phone}`} className="tnum underline">{ride.passenger_info.destination_phone}</a></dd></div>
        )}
        {ride.notes && <div className="flex gap-2"><dt className="w-16 shrink-0 font-semibold text-ink-500">Notes</dt><dd>{ride.notes}</dd></div>}
          {ride.active_assignment?.vehicle && (
            <div className="flex gap-2"><dt className="w-16 shrink-0 font-semibold text-ink-500">Vehicle</dt><dd>{vehicleLabel(ride.active_assignment.vehicle)}</dd></div>
          )}
          <div className="flex gap-2"><dt className="w-16 shrink-0 font-semibold text-ink-500">Fare</dt><dd className="tnum">{formatMoney(ride.price_cents)}</dd></div>
          {ride.total_distance_miles != null && (
            <div className="flex gap-2"><dt className="w-16 shrink-0 font-semibold text-ink-500">Distance</dt><dd className="tnum">{ride.total_distance_miles} mi</dd></div>
          )}
        </dl>
        <ExecutionControls rideId={ride.id} statusCode={ride.status.code} canStart={isScheduledToday(ride.scheduled_pickup_at, session.timezone)} gpsDistanceMiles={ride.gps_distance_miles ?? null} returnRide={returnRide} />
      </Card>


    </div>
  );
}
