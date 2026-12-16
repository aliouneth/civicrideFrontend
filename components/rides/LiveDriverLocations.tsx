"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { statusMeta } from "@/lib/ride-status";

export type ActiveDriverLocation = {
  driver_id: number;
  driver_name: string;
  ride_id: number;
  vehicle_id: number | null;
  vehicle_label: string | null;
  vehicle_plate: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  pickup_address: string;
  dropoff_address: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  recorded_at: string | null;
};

const ActiveRidesMap = dynamic(() => import("./ActiveRidesMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] items-center justify-center rounded-xl border border-line bg-card text-sm text-ink-500">
      Loading map…
    </div>
  ),
});

function formatAge(iso: string | null): string {
  if (!iso) return "no recent fix";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "just now";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m ago`;
}

export function LiveDriverLocations() {
  const [locations, setLocations] = useState<ActiveDriverLocation[]>([]);
  const [selectedRideId, setSelectedRideId] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch("/api/drivers/locations", { cache: "no-store" });
      if (!response.ok) {
        if (!silent) setError("Could not load active rides.");
        return;
      }
      const body = await response.json();
      const data: ActiveDriverLocation[] = body.data ?? [];
      setLocations(data);
      setLastUpdated(new Date());
      setError(null);
    } catch {
      if (!silent) setError("Could not load active rides.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      void refresh(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [refresh]);

  // Keep selection valid as rides come and go.
  useEffect(() => {
    if (selectedRideId == null) return;
    if (!locations.some((l) => l.ride_id === selectedRideId)) setSelectedRideId(null);
  }, [locations, selectedRideId]);

  const withLocation = useMemo(
    () => locations.filter((l) => l.latitude != null && l.longitude != null).length,
    [locations],
  );

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-500">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-800">
            <span className="h-2 w-2 rounded-full bg-ok-fg" aria-hidden="true" />
            {locations.length} active {locations.length === 1 ? "ride" : "rides"}
          </span>
          <span>{withLocation} reporting location</span>
          <span>
            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Refreshing…"} · auto-refresh 15s
          </span>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink-700 hover:bg-paper"
        >
          Refresh now
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-bad-fg/25 bg-bad-bg px-3 py-2 text-sm text-bad-fg">{error}</p>
      )}

      <div className="space-y-2">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setMapExpanded((v) => !v)}
            className="rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink-700 hover:bg-paper"
            aria-pressed={mapExpanded}
            aria-label={mapExpanded ? "Collapse map" : "Expand map"}
            title={mapExpanded ? "Collapse map" : "Expand map"}
          >
            {mapExpanded ? "Collapse map" : "Expand map"}
          </button>
        </div>
        <ActiveRidesMap
          locations={locations}
          selectedRideId={selectedRideId}
          onSelect={setSelectedRideId}
          expanded={mapExpanded}
        />
      </div>

      {locations.length === 0 && !loading ? (
        <p className="rounded-xl border border-line bg-card p-4 text-sm text-ink-500">
          No active rides. This list appears once a driver starts a ride.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {locations.map((location) => {
            const meta = statusMeta(location.status);
            const hasLocation = location.latitude != null && location.longitude != null;
            const selected = location.ride_id === selectedRideId;
            return (
              <button
                type="button"
                key={location.ride_id}
                onClick={() => setSelectedRideId(location.ride_id)}
                className={`rounded-xl border p-4 text-left transition ${
                  selected
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : "border-line bg-card hover:border-brand-300 hover:bg-paper"
                }`}
                aria-pressed={selected}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink-900">{location.driver_name}</p>
                    <p className="text-xs text-ink-500">Ride #{location.ride_id}</p>
                    {(location.vehicle_label || location.vehicle_plate) && (
                      <p className="mt-1 text-xs text-ink-500">
                        Vehicle: {location.vehicle_label ?? [location.vehicle_make, location.vehicle_model].filter(Boolean).join(" ")}
                        {location.vehicle_plate ? ` · ${location.vehicle_plate}` : ""}
                      </p>
                    )}
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${meta.classes}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
                    {meta.label}
                  </span>
                </div>

                <p className="mt-2 text-sm text-ink-700">
                  <span className="font-medium">From:</span> {location.pickup_address}
                </p>
                <p className="text-sm text-ink-700">
                  <span className="font-medium">To:</span> {location.dropoff_address}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                  {hasLocation ? (
                    <>
                      <span className="font-medium text-ok-fg">● GPS live</span>
                      <span>{formatAge(location.recorded_at)}</span>
                      {location.accuracy_meters != null && <span>±{Math.round(location.accuracy_meters)} m</span>}
                    </>
                  ) : (
                    <span className="font-medium text-warn-fg">● Waiting for GPS</span>
                  )}
                </div>

                {hasLocation && (
                  <a
                    className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    Open in Google Maps
                  </a>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
