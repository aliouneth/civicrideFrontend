"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { statusMeta } from "@/lib/ride-status";
import { currentMonthKey, formatDateTime, formatMoney } from "@/lib/format";
import type { Ride } from "@/lib/api";
import {
  DISCLAIMER_TEXT,
  DriverRidePrintReport,
  isAttestableRide,
  reportMonthLabel,
  type DriverRideReportData,
} from "./DriverRidePrintReport";

interface DriverOption {
  id: number;
  name: string;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className="tnum mt-1 text-lg font-bold">{value}</p>
    </div>
  );
}

function RideList({ rides, timeZone }: { rides: Ride[]; timeZone: string }) {
  if (rides.length === 0) {
    return (
      <p className="mt-2 rounded-xl border border-line bg-card px-4 py-6 text-center text-sm text-ink-500">
        No rides for this month.
      </p>
    );
  }

  return (
    <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
      {rides.map((ride) => {
        const meta = statusMeta(ride.status?.code ?? "");
        return (
          <li key={ride.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="tnum text-sm font-semibold">
                  {formatDateTime(ride.scheduled_pickup_at, timeZone)}
                </p>
                <p className="mt-0.5 text-sm text-ink-700">{ride.passenger_info?.name ?? "—"}</p>
              </div>
              <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${meta.classes}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            </div>

            <div className="mt-2 text-sm text-ink-600">
              <p className="break-words">{ride.pickup_address}</p>
              <p className="break-words">→ {ride.dropoff_address}</p>
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
              <span>
                Mileage <strong className="tnum font-semibold text-ink-900">{ride.mileage_claimed != null ? `${ride.mileage_claimed} mi` : "—"}</strong>
              </span>
              <span>
                Fare <strong className="tnum font-semibold text-ink-900">{formatMoney(ride.price_cents)}</strong>
              </span>
              <span>
                Attested <strong className="font-semibold text-ink-900">{ride.attested_at ? formatDateTime(ride.attested_at, timeZone) : "—"}</strong>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Monthly driver rides report.
 * - mode "self": the logged-in driver's own rides (driver app).
 * - mode "any": pick any of the agency's drivers (scheduler reports page).
 * Fetched through the BFF proxy so the tenant cookie/header always applies.
 */
export function DriverRideReport({ mode, timeZone, agency }: { mode: "self" | "any"; timeZone: string; agency?: string }) {
  const [month, setMonth] = useState(() => currentMonthKey(timeZone));
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [driverId, setDriverId] = useState("");
  const [report, setReport] = useState<DriverRideReportData | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attesting, setAttesting] = useState(false);
  const [attestMessage, setAttestMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const printRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!preview) return;
    printRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [preview]);

  // Support-team submissions are intake records, not completed trips.
  const visibleRides = report?.rides.filter((ride) => ride.status?.code !== "submitted_by_support_team") ?? [];
  // Cancelled return legs stay in the list (as cancelled) but are not claimable.
  const eligibleRides = visibleRides.filter(isAttestableRide);
  const pendingRides = eligibleRides.filter((ride) => !ride.attested_at);
  const attestableCount = report?.summary.attestable ?? eligibleRides.length;
  const allAttested = report !== null && pendingRides.length === 0;

  async function loadDrivers() {
    try {
      const res = await fetch("/api/drivers?page=100");
      if (!res.ok) throw new Error("Could not load the driver list.");
      const body = await res.json();
      const options: DriverOption[] = (body?.data ?? []).map((d: { id: number; user?: { name?: string } }) => ({
        id: d.id,
        name: d.user?.name ?? `Driver #${d.id}`,
      }));
      setDrivers(options);
      if (options.length > 0) setDriverId(String(options[0].id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load drivers.");
    }
  }

  async function attest() {
    if (!report || pendingRides.length === 0) return;
    setAttesting(true);
    setError(null);
    setAttestMessage(null);
    try {
      const res = await fetch("/api/drivers/me/rides/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ride_ids: pendingRides.map((ride) => ride.id) }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? "Attestation failed.");
      }
      const body = (await res.json()) as { attested: number };
      const attestedIds = new Set(pendingRides.map((ride) => ride.id));
      setReport((prev) => {
        if (!prev) return prev;
        const rides = prev.rides.map((ride) =>
          attestedIds.has(ride.id) && !ride.attested_at ? { ...ride, attested_at: new Date().toISOString() } : ride,
        );
        return {
          ...prev,
          rides,
          summary: {
            ...prev.summary,
            attested: rides.filter((ride) => ride.attested_at && isAttestableRide(ride)).length,
          },
        };
      });
      setAttestMessage(`${body.attested} ride(s) attested.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Attestation failed.");
    } finally {
      setAttesting(false);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    setPreview(false);
    setAttestMessage(null);
    try {
      const params = new URLSearchParams({ month });
      if (mode === "any" && driverId) params.set("driver_profile_id", driverId);
      const res = await fetch(`/api/drivers/report?${params}`);
      if (!res.ok) throw new Error("Could not load the report.");
      setReport(await res.json());
      setGeneratedAt(new Date().toISOString());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  const summary = report?.summary;

  return (
    <div>
      <div className="no-print">
        <Card>
          <div className="flex flex-wrap items-end gap-4">
            {mode === "any" && (
              <label className="flex flex-col gap-1 text-sm font-medium text-ink-700">
                Driver
                <select
                  value={driverId}
                  onChange={(e) => setDriverId(e.target.value)}
                  onFocus={() => {
                    if (drivers.length === 0) void loadDrivers();
                  }}
                  className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
                >
                  {drivers.length === 0 && <option value="">Loading…</option>}
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>
            )}
            <Input type="month" label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Button loading={loading} onClick={() => void load()}>
              Load report
            </Button>
          </div>
        </Card>
      </div>
      {error && <p role="alert" className="no-print mt-2 text-sm font-medium text-bad-fg">{error}</p>}

      {report && summary && (
        <>
          <section aria-label="Monthly report" className="no-print mt-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Monthly rides</h2>
                <p className="text-sm text-ink-500">{report.driver.name} — {reportMonthLabel(report.month)}</p>
              </div>
              <Button variant="ghost" disabled={loading} onClick={() => setPreview(true)}>
                Print report
              </Button>
            </div>

            <Card className="mt-3">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Total rides" value={String(summary.rides ?? 0)} />
                <Stat label="Completed" value={String(summary.completed ?? 0)} />
                <Stat label="Mileage claimed" value={`${summary.mileage_claimed_miles ?? summary.mileage_claimed ?? 0} mi`} />
                <Stat label="Completed fares" value={formatMoney(summary.fare_cents ?? 0)} />
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-ink-500">
                <span>Cancelled <strong className="font-semibold text-ink-900">{summary.cancelled ?? 0}</strong></span>
                <span>
                  Attested{" "}
                  <strong className="font-semibold text-ink-900">
                    {attestableCount === 0
                      ? "—"
                      : `${summary.attested ?? 0}/${attestableCount}`}
                  </strong>
                </span>
                <span>Distance <strong className="tnum font-semibold text-ink-900">{summary.distance_miles ?? 0} mi</strong></span>
              </div>
            </Card>

            <h3 className="mt-5 text-sm font-semibold">Ride details</h3>
            <RideList rides={visibleRides} timeZone={timeZone} />

            {mode === "self" && !allAttested && (
              <div className="mt-5 rounded-xl border border-bad-fg/30 bg-bad-bg p-5">
                <p className="text-sm leading-relaxed text-ink-700">{DISCLAIMER_TEXT}</p>
                <div className="mt-4">
                  <Button variant="danger" loading={attesting} onClick={() => void attest()}>
                    I attest
                  </Button>
                </div>
              </div>
            )}
            {mode === "self" && allAttested && attestMessage && (
              <p role="status" className="mt-4 text-sm font-medium text-ok-fg">{attestMessage}</p>
            )}
          </section>

          {preview && (
            <div
              className="no-print fixed inset-0 z-50 overflow-y-auto bg-ink-900/60 p-3 sm:p-6"
              role="presentation"
              onClick={() => setPreview(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="print-preview-title"
                className="mx-auto w-full max-w-6xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3 shadow">
                  <div>
                    <h2 id="print-preview-title" className="text-base font-semibold">Print preview</h2>
                    <p className="text-xs text-ink-500">Landscape A4 · ready to print or save as PDF</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setPreview(false)}>Close</Button>
                    <Button ref={printRef} onClick={() => window.print()}>Print</Button>
                  </div>
                </div>
                <div className="rounded-xl bg-paper p-2 shadow-xl sm:p-6">
                  <DriverRidePrintReport
                    report={report}
                    rides={visibleRides}
                    timeZone={timeZone}
                    generatedAt={generatedAt}
                    agency={agency}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="print-only">
            <DriverRidePrintReport
              report={report}
              rides={visibleRides}
              timeZone={timeZone}
              generatedAt={generatedAt}
              agency={agency}
            />
          </div>
        </>
      )}
    </div>
  );
}
