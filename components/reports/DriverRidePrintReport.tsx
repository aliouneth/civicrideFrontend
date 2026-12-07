import type { Ride } from "@/lib/api";
import { formatDateTime, formatMoney } from "@/lib/format";

export interface DriverRideReportData {
  driver: { id: number; name: string };
  month: string;
  summary: {
    rides: number;
    completed: number;
    cancelled: number;
    attested?: number;
    attestable?: number;
    fare_cents: number;
    distance_miles: number;
    mileage_claimed?: number;
    mileage_claimed_miles?: number;
  };
  rides: Ride[];
}

/**
 * The server decides what may be claimed: completed trips, plus cancelled
 * trips that were not a split return leg. A cancelled return was closed with
 * its outbound and never driven, so it stays visible as cancelled but is not
 * attestable or payable. The fallback mirrors the rule for older payloads.
 */
export function isAttestableRide(ride: Ride): boolean {
  if (typeof ride.is_attestable === "boolean") {
    return ride.is_attestable;
  }

  const code = ride.status?.code ?? "";
  return code === "completed" || (code === "cancelled" && !ride.is_return_leg);
}

export const DISCLAIMER_TEXT = `I declare this account of daily expenses is true and correct. These are actual, reasonable and necessary expenses incurred by me in the performance of my duties required by the public service. No part of this account has been previously reimbursed to me. I certify that I have read and understand the Vehicle Usage Policy (Admin Rule AR05-01) and the Travel Regulation Policy (Admin Rule AR04-01) and do adhere to all provisions of them. These Admin Rules can be obtained from the County's intranet site on the County Executives page or contact your department head or supervisor for a copy.`;

export function reportMonthLabel(key: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${key}-01T00:00:00Z`));
}

function SheetStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">{label}</p>
      <p className="tnum mt-0.5 text-base font-bold">{value}</p>
    </div>
  );
}

/**
 * Print-ready monthly report. Rendered inside the print preview and again in a
 * print-only container, so the browser prints the document rather than the app
 * chrome. Intended for A4 landscape via the `.print-sheet` print rules.
 */
export function DriverRidePrintReport({ report, rides, timeZone, generatedAt, agency }: {
  report: DriverRideReportData;
  rides: Ride[];
  timeZone: string;
  generatedAt: string | null;
  agency?: string;
}) {
  const summary = report.summary;
  const eligible = rides.filter(isAttestableRide);
  const pending = eligible.filter((ride) => !ride.attested_at);
  const attestableCount = summary.attestable ?? eligible.length;
  const miles = rides.reduce((sum, ride) => sum + (ride.mileage_claimed ?? 0), 0);

  return (
    <div className="print-sheet mx-auto w-full max-w-5xl bg-white p-6 text-ink-900 shadow-sm sm:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-brand-600 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-600">CivicRide</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">Monthly driver ride report</h2>
        </div>
        <p className="text-xs text-ink-500">
          {generatedAt ? `Generated ${formatDateTime(generatedAt, timeZone)}` : "Monthly transportation record"}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Driver</dt>
          <dd className="mt-0.5 font-semibold">{report.driver.name}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Reporting period</dt>
          <dd className="mt-0.5 font-semibold">{reportMonthLabel(report.month)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Agency</dt>
          <dd className="mt-0.5 font-semibold">{agency || "—"}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Attested</dt>
          <dd className="tnum mt-0.5 font-semibold">
            {attestableCount === 0
              ? "—"
              : `${summary.attested ?? 0} / ${attestableCount}`}
          </dd>
        </div>
      </dl>

      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
        <SheetStat label="Total rides" value={String(summary.rides ?? 0)} />
        <SheetStat label="Completed" value={String(summary.completed ?? 0)} />
        <SheetStat label="Mileage claimed" value={`${summary.mileage_claimed_miles ?? summary.mileage_claimed ?? 0} mi`} />
        <SheetStat label="Completed fares" value={formatMoney(summary.fare_cents ?? 0)} />
      </div>

      <h3 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-500">Ride details</h3>
      {rides.length === 0 ? (
        <p className="mt-2 rounded-lg border border-line bg-paper px-4 py-6 text-center text-sm text-ink-500">
          No rides were assigned for this period.
        </p>
      ) : (
        <table className="mt-2 w-full border-collapse text-xs">
          <thead>
            <tr className="bg-brand-50 text-ink-700">
              <th className="border border-line px-2 py-2 text-left font-semibold">Date &amp; time</th>
              <th className="border border-line px-2 py-2 text-left font-semibold">Passenger</th>
              <th className="border border-line px-2 py-2 text-left font-semibold">Route</th>
              <th className="border border-line px-2 py-2 text-left font-semibold">Status</th>
              <th className="border border-line px-2 py-2 text-left font-semibold">Attested</th>
              <th className="tnum border border-line px-2 py-2 text-right font-semibold">Miles</th>
              <th className="tnum border border-line px-2 py-2 text-right font-semibold">Fare</th>
            </tr>
          </thead>
          <tbody>
            {rides.map((ride, index) => (
              <tr key={ride.id} className={index % 2 === 1 ? "bg-paper/60" : undefined}>
                <td className="tnum whitespace-nowrap border border-line px-2 py-2 align-top">
                  {formatDateTime(ride.scheduled_pickup_at, timeZone)}
                </td>
                <td className="border border-line px-2 py-2 font-medium align-top">
                  {ride.passenger_info?.name ?? "—"}
                </td>
                <td className="border border-line px-2 py-2 align-top">
                  <span className="block">{ride.pickup_address}</span>
                  <span className="block">→ {ride.dropoff_address}</span>
                </td>
                <td className="whitespace-nowrap border border-line px-2 py-2 align-top">
                  {statusMetaLabel(ride)}
                </td>
                <td className="tnum whitespace-nowrap border border-line px-2 py-2 align-top">
                  {ride.attested_at ? formatDateTime(ride.attested_at, timeZone) : "—"}
                </td>
                <td className="tnum border border-line px-2 py-2 text-right align-top">
                  {ride.mileage_claimed != null ? ride.mileage_claimed.toFixed(1) : "—"}
                </td>
                <td className="tnum border border-line px-2 py-2 text-right align-top">
                  {ride.price_cents != null ? formatMoney(ride.price_cents) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-brand-50 font-semibold">
              <td className="border border-line px-2 py-2" colSpan={5}>
                Total · {rides.length} ride{rides.length === 1 ? "" : "s"}
              </td>
              <td className="tnum border border-line px-2 py-2 text-right">{miles.toFixed(1)}</td>
              <td className="tnum border border-line px-2 py-2 text-right">{formatMoney(summary.fare_cents ?? 0)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      {rides.length > 0 && (
        <p className="mt-1 text-[10px] text-ink-500">
          Fares are scheduled estimates until a ride is completed; only completed fares are included in the total.
        </p>
      )}

      {attestableCount > 0 && (
        <div className="mt-6 border-t border-line pt-4 text-xs">
          {pending.length > 0 ? (
            <>
              <p className="font-bold uppercase tracking-wide">Certification</p>
              <p className="mt-1 leading-relaxed">{DISCLAIMER_TEXT}</p>
              <div className="mt-8 grid grid-cols-2 gap-10">
                <div className="border-t border-ink-900 pt-1">Driver signature</div>
                <div className="border-t border-ink-900 pt-1">Date</div>
              </div>
            </>
          ) : (
            <p>
              <span className="font-bold uppercase tracking-wide">Attestation:</span>{" "}
              All eligible rides for this period were attested electronically.
            </p>
          )}
        </div>
      )}

      <p className="mt-6 border-t border-line pt-2 text-[10px] text-ink-500">
        CivicRide · Confidential transportation record · {report.driver.name} · {reportMonthLabel(report.month)}
      </p>
    </div>
  );
}

function statusMetaLabel(ride: Ride): string {
  // Importing statusMeta at the top would pull UI-only badge classes into the
  // print document; the label alone is what belongs on paper.
  return ride.status?.label ?? ride.status?.code ?? "—";
}
