"use client";

import { useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { currentMonthKey, formatDateTime, formatMoney } from "@/lib/format";

interface AttestationRow {
  id: number;
  attested_at: string | null;
  driver: string | null;
  driver_profile_id: number;
  ride_duration_minutes?: number | null;
  ride: {
    id: number;
    status?: { code: string; label?: string };
    passenger_info?: { name?: string };
    pickup_address: string;
    dropoff_address: string;
    scheduled_pickup_at: string;
    mileage_claimed?: number | null;
    total_distance_miles?: number | null;
    price_cents?: number | null;
    ride_duration_minutes?: number | null;
  } | null;
}

interface DriverOption { id: number; name: string; }

function mileageMismatch(row: AttestationRow): boolean {
  const claimed = row.ride?.mileage_claimed;
  const calc = row.ride?.total_distance_miles;
  if (claimed == null || calc == null) return false;
  const calcNum = Number(calc);
  const claimedNum = Number(claimed);
  if (!Number.isFinite(calcNum) || !Number.isFinite(claimedNum) || calcNum <= 0) return false;
  return Math.abs(claimedNum - calcNum) / calcNum >= 0.1;
}

export function AttestedRidesClient({ timeZone }: { timeZone: string }) {
  const [rows, setRows] = useState<AttestationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState(() => currentMonthKey(timeZone));
  const [driverId, setDriverId] = useState("");
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [mileageRateCents, setMileageRateCents] = useState<number | null>(null);
  const [agencyName, setAgencyName] = useState<string>("");
  const [consolidating, setConsolidating] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Attested rides";
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/tenant");
        if (res.ok) {
          const body = await res.json();
          setMileageRateCents(body?.mileage_rate_cents ?? null);
          setAgencyName(body?.name ?? "");
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/drivers?page=100");
        if (res.ok) {
          const body = await res.json();
          const options: DriverOption[] = (body?.data ?? []).map((d: { id: number; user?: { name?: string } }) => ({
            id: d.id,
            name: d.user?.name ?? `Driver #${d.id}`,
          }));
          setDrivers(options);
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      setSaveError(null);
      try {
        const params = new URLSearchParams({ month });
        if (driverId) params.set("driver_profile_id", driverId);
        const res = await fetch(`/api/drivers/attestations?${params}`);
        if (!res.ok) throw new Error("Could not load attested rides.");
        const body = await res.json();
        const nextRows: AttestationRow[] = ((body.data ?? []) as AttestationRow[]).filter(
          (row) => row.ride?.status?.code !== "submitted_by_support_team",
        );
        setRows(nextRows);
        const nextDrafts: Record<number, string> = {};
        for (const row of nextRows) {
          if (row.ride) nextDrafts[row.ride.id] = row.ride.mileage_claimed != null ? String(row.ride.mileage_claimed) : "";
        }
        setDrafts(nextDrafts);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load.");
      } finally {
        setLoading(false);
      }
    })();
  }, [month, driverId]);

  useEffect(() => {
    if (!driverId) setConsolidating(false);
  }, [driverId]);

  const totalClaimed = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.ride?.mileage_claimed) || 0), 0),
    [rows],
  );
  const totalCostCents = mileageRateCents != null ? Math.round(totalClaimed * mileageRateCents) : null;

  const hasMismatch = useMemo(() => rows.some(mileageMismatch), [rows]);

  async function saveMileage(rideId: number) {
    const raw = drafts[rideId] ?? "";
    const value = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(value) || value < 0) {
      setSaveError("Enter a valid claimed mileage (0 or more).");
      return;
    }
    setSavingId(rideId);
    setSaveError(null);
    try {
      const res = await fetch(`/api/rides/${rideId}/mileage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mileage_claimed: value }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { message?: string }).message ?? "Could not update mileage.");
      }
      const updated = (await res.json()) as { mileage_claimed?: number | null };
      const nextClaimed = updated.mileage_claimed ?? value;
      setRows((prev) =>
        prev.map((row) =>
          row.ride?.id === rideId ? { ...row, ride: { ...row.ride, mileage_claimed: nextClaimed } } : row,
        ),
      );
      setDrafts((prev) => ({ ...prev, [rideId]: String(nextClaimed) }));
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not update mileage.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <div className="hidden print:flex items-center gap-3 mb-4">
        <Logo height={32} />
        <span className="text-lg font-bold text-brand-800">{agencyName}</span>
      </div>
      <h1 className="text-2xl font-bold">Attested rides</h1>
      <p className="mt-1 text-sm text-ink-500">Rides drivers have attested.</p>
      <p className="hidden print:block mt-2 text-sm text-ink-600">
        Month: {month} · {driverId ? (drivers.find((d) => String(d.id) === driverId)?.name ?? "Selected driver") : "All drivers"}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-4 print:hidden">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink-700">
          Driver
          <select
            value={driverId}
            onChange={(e) => setDriverId(e.target.value)}
            className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          >
            <option value="">All drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink-700">
          Month
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
        </label>
        {driverId && rows.length > 0 && (
          <button
            type="button"
            onClick={() => { setConsolidating((v) => !v); setSaveError(null); }}
            className={`rounded-lg border px-3 py-2.5 text-sm font-semibold ${consolidating ? "border-brand-300 bg-brand-50 text-brand-800" : "border-line bg-card text-ink-700 hover:bg-ink-50"}`}
          >
            {consolidating ? "Done consolidating" : "Consolidate"}
          </button>
        )}
      </div>

      {error && <p role="alert" className="mt-2 text-sm font-medium text-bad-fg">{error}</p>}
      {saveError && <p role="alert" className="mt-2 text-sm font-medium text-bad-fg">{saveError}</p>}
      {!loading && driverId && hasMismatch && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Rows highlighted in amber have a claimed mileage that differs from the calculated distance by 10% or more.
        </p>
      )}

      {!loading && rows.length > 0 && (
        <>
          <div className="mt-4 flex items-center justify-between print:hidden">
          <p className="text-sm font-semibold text-ink-700">
            Total mileage claimed: {totalClaimed.toFixed(1)} mi
            {mileageRateCents != null && (
              <> · Total cost of miles: {formatMoney(Math.round(totalClaimed * mileageRateCents))}</>
            )}
          </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            >
              Print
            </button>
          </div>
          <div className="hidden print:block mt-2 text-sm text-ink-600">
            Total mileage claimed: {totalClaimed.toFixed(1)} mi
          {mileageRateCents != null && (
            <> · Total cost of miles: {formatMoney(Math.round(totalClaimed * mileageRateCents))}</>
          )}
          </div>
        </>
      )}

      {loading ? (
        <p className="mt-4 text-sm text-ink-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 rounded-xl border border-line bg-card px-4 py-6 text-center text-sm text-ink-500">
          No attested rides.
        </p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-semibold uppercase tracking-wide text-ink-500">
                <th className="px-3 py-2">Attested</th>
                {!driverId && <th className="px-3 py-2">Driver</th>}
                <th className="px-3 py-2">Passenger</th>
                <th className="px-3 py-2">Route</th>
                <th className="px-3 py-2 text-right">Calculated mileage</th>
                <th className="px-3 py-2 text-right">Claimed mileage</th>
                <th className="px-3 py-2 text-right">Ride duration</th>
                <th className="px-3 py-2 text-right">Total cost of miles</th>
                {consolidating && <th className="px-3 py-2 text-right print:hidden">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const mismatch = driverId !== "" && mileageMismatch(r);
                const rideId = r.ride?.id;
                const draft = rideId != null ? (drafts[rideId] ?? "") : "";
                return (
                  <tr key={r.id} className={mismatch ? "bg-amber-50" : undefined}>
                    <td className="tnum whitespace-nowrap px-3 py-2.5">{r.attested_at ? formatDateTime(r.attested_at, timeZone) : "—"}</td>
                    {!driverId && <td className="px-3 py-2.5">{r.driver ?? "—"}</td>}
                    <td className="px-3 py-2.5">{r.ride?.passenger_info?.name ?? "—"}</td>
                    <td className="max-w-[10rem] px-3 py-2.5 text-ink-600">
                      <span className="block truncate">{r.ride?.pickup_address}</span>
                      <span className="block truncate">→ {r.ride?.dropoff_address}</span>
                    </td>
                    <td className="tnum px-3 py-2.5 text-right">
                      {r.ride?.total_distance_miles != null ? `${Number(r.ride.total_distance_miles).toFixed(1)} mi` : "—"}
                    </td>
                    <td className="tnum px-3 py-2.5 text-right">
                      {consolidating && rideId != null ? (
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={draft}
                          onChange={(e) => setDrafts((prev) => ({ ...prev, [rideId]: e.target.value }))}
                          className="w-24 rounded-md border border-line bg-white px-2 py-1 text-right text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
                          aria-label={`Claimed mileage for ride ${rideId}`}
                        />
                      ) : (
                        r.ride?.mileage_claimed != null ? `${Number(r.ride.mileage_claimed).toFixed(1)} mi` : "—"
                      )}
                    </td>
                    <td className="tnum px-3 py-2.5 text-right">{r.ride_duration_minutes != null || r.ride?.ride_duration_minutes != null ? `${(Math.ceil(((r.ride_duration_minutes ?? r.ride?.ride_duration_minutes ?? 0) / 60) * 4) / 4).toFixed(2)} h` : "—"}</td>
                    <td className="tnum px-3 py-2.5 text-right">
                      {r.ride?.mileage_claimed != null && mileageRateCents != null
                        ? formatMoney(Math.round(Number(r.ride.mileage_claimed) * mileageRateCents))
                        : "—"}
                    </td>
                    {consolidating && (
                      <td className="px-3 py-2.5 text-right print:hidden">
                        {rideId != null && (
                          <button
                            type="button"
                            onClick={() => void saveMileage(rideId)}
                            disabled={savingId === rideId}
                            className="rounded-md border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
                          >
                            {savingId === rideId ? "Saving…" : "Save"}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line bg-ink-50/40 font-semibold text-ink-900">
                <td className="px-3 py-2.5" colSpan={driverId ? 4 : 5}>Total</td>
                <td className="tnum px-3 py-2.5 text-right">{totalClaimed.toFixed(1)} mi</td>
                <td className="px-3 py-2.5" />
                <td className="tnum px-3 py-2.5 text-right">{totalCostCents != null ? formatMoney(totalCostCents) : "—"}</td>
                {consolidating && <td className="px-3 py-2.5 print:hidden" />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
