// Typed Laravel API client. Server Components pass token+tenant+timezone
// explicitly (from cookies); client components use apiFromBrowser() instead.
import { browserTimezone } from "./timezone";

const DEFAULT_API_BASE = "http://localhost:8000/api/v1";

/**
 * Normalize a configured API base. Tolerates origin-only values
 * ("https://api.example.com" → "https://api.example.com/api/v1") so a
 * missing "/api/v1" suffix can never produce Laravel's
 * "The route auth/login could not be found." 404.
 */
export function normalizeApiBase(raw: string | undefined | null): string {
  const base = (raw ?? "").trim().replace(/\/+$/, "");
  if (!base) {
    return DEFAULT_API_BASE;
  }
  return /\/api\/v1$/.test(base) ? base : `${base}/api/v1`;
}

/**
 * Server-side base URL for Laravel. Prefers the runtime-only
 * API_BASE_INTERNAL (read live from process.env, so Docker can point the
 * BFF at http://backend:8000 without rebuilding) and falls back to the
 * build-time NEXT_PUBLIC_API_BASE.
 */
export function resolveApiBase(): string {
  return normalizeApiBase(
    process.env.API_BASE_INTERNAL ?? process.env.NEXT_PUBLIC_API_BASE ?? DEFAULT_API_BASE,
  );
}

export interface CursorPage<T> {
  data: T[];
  next_cursor: string | null;
  next_page_url: string | null;
  prev_cursor: string | null;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}

export async function apiFetch<T>(
  path: string,
  opts: { token: string; tenant: string; timezone?: string; init?: RequestInit; revalidate?: number } ,
): Promise<T> {
  // An empty tenant is no claim at all: the API then falls back to the bearer
  // token, so a driver whose tenant cookie was lost still gets their agency.
  const tenant = (opts.tenant ?? "").trim();

  const res = await fetch(`${resolveApiBase()}${path}`, {
    ...opts.init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${opts.token}`,
      ...(tenant ? { "X-Tenant": tenant } : {}),
      // Day/month filters are calendar days on the user's clock, not the server's.
      ...(opts.timezone ? { "X-Timezone": opts.timezone } : {}),
      ...(opts.init?.headers ?? {}),
    },
    // Explicit cache semantics (Next.js 16): dynamic ops data defaults to fresh.
    cache: opts.revalidate ? undefined : "no-store",
    next: opts.revalidate ? { revalidate: opts.revalidate } : undefined,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({ message: res.statusText }))) as ApiError;
    throw new Error(body.message || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export class ApiErrorResponse extends Error {
  status: number;
  body: ApiError;
  constructor(status: number, body: ApiError) {
    super(body.message || `Request failed (${status})`);
    this.name = "ApiErrorResponse";
    this.status = status;
    this.body = body;
  }
}

export async function apiFromBrowser<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  // Same-origin BFF proxy (app/api/[...path]): attaches the httpOnly
  // token + tenant cookies server-side, so no CORS and no client secrets.
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      // The proxy also falls back to the cr_tz cookie for raw fetch() calls.
      "X-Timezone": browserTimezone(),
      ...(init?.headers ?? {}),
    },
    credentials: "same-origin",
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({ message: res.statusText }))) as ApiError;
    throw new ApiErrorResponse(res.status, body);
  }
  return (await res.json()) as T;
}

/* ---------------- Domain types (mirror backend JSON) ---------------- */

export interface Role { name: string }
export interface Tenant { name: string; slug: string }
/** Shape of GET /tenant — settings are the typed tenant_setting columns. */
export interface TenantSettings {
  allow_driver_self_assignment?: boolean;
  allow_support_team_ride_submission?: boolean;
  agency_owns_fleet?: boolean;
  timezone?: string;
  currency?: string;
}
export interface TenantResponse extends Tenant {
  settings?: TenantSettings;
}
/** Active Support Team user returned by GET /support-team-users. */
export interface SupportUser { id: number; name: string; email: string }

/** Agency-owned fleet vehicle (GET /vehicles, GET /drivers/:id). */
export interface Vehicle {
  id: number;
  label: string | null;
  make: string;
  model: string;
  year: number;
  color: string;
  plate: string;
  seats: number;
  type: string;
  status: "active" | "maintenance" | "retired";
  insurance_expiry: string | null;
  registration_expiry: string | null;
  notes: string | null;
  drivers?: { id: number; user?: { id: number; name: string } }[];
}

export function vehicleLabel(v: Pick<Vehicle, "label" | "make" | "model" | "year" | "plate">): string {
  const name = v.label?.trim() || [v.make, v.model, v.year].filter(Boolean).join(" ");
  return `${name} · ${v.plate}`;
}

export interface DriverProfile {
  id: number;
  onboarding_status: string;
  tenant?: Tenant | null;
  availability: { weekday: number; start_time: string; end_time: string }[];
  documents: { id: number; type: string; file_path: string; mime_type: string | null; verified_at: string | null; created_at: string }[];
  default_vehicle?: Vehicle | null;
}
export interface User {
  id: number; name: string; email: string; phone?: string | null;
  role: Role; is_active: boolean; is_platform_admin?: boolean;
  must_change_password?: boolean;
  tenant?: Tenant | null;
  driver_profile?: DriverProfile | null;
}
/** Create-user response: the user plus a one-time temporary password. */
export interface CreateUserResult {
  user: User;
  temporary_password: string;
}
export interface RideStatus { code: string; label: string; is_terminal: boolean }
export interface Assignment {
  id: number; driver_profile_id: number; assigned_at: string;
  unassigned_at: string | null; self_assigned: boolean;
  driver?: { id: number; user?: User };
  vehicle?: Vehicle | null;
}
export interface RecurrenceRule {
  frequency: "daily" | "weekly" | "monthly";
  interval: number;
  count: number | null;
  until: string | null;
  label?: string | null;
}

/** One recurring series as listed by GET /ride-series. */
export interface RideSeriesSummary {
  series_key: string;
  label: string | null;
  recurrence: RecurrenceRule | null;
  occurrences: number;
  open_count: number;
  first_pickup_at: string | null;
  last_pickup_at: string | null;
  next_pickup_at: string | null;
  total_price_cents: number;
}

export interface RideSeriesDetail extends RideSeriesSummary {
  rides: Ride[];
}

/** A grouping bucket from GET /rides/board. */
export interface BoardGroup {
  key: string;
  label: string;
  count: number;
  meta: {
    series_key?: string | null;
    occurrence_of?: number | null;
    next_pickup_at?: string | null;
    phone?: string | null;
    series_count?: number;
  };
  rides: Ride[];
}

export type BoardGrouping = "day" | "series" | "passenger" | "driver" | "none";

export interface Board {
  by: BoardGrouping;
  window_days: number;
  past_days: number;
  include_completed: boolean;
  total: number;
  truncated: boolean;
  groups: BoardGroup[];
}

export interface Ride {
  id: number; status: RideStatus;
  passenger_info: { name: string; phone: string; additional_riders?: number | null; destination_phone?: string | null; wheelchair?: boolean; child_seat?: boolean };
  pickup_address: string; pickup_lat: number; pickup_lng: number;
  dropoff_address: string; dropoff_lat: number; dropoff_lng: number;
  scheduled_pickup_at: string; actual_pickup_at: string | null; actual_dropoff_at: string | null;
  priority: number; notes: string | null; price_cents: number | null; mileage_claimed?: number | null;
  trip_type: "one_way" | "roundtrip";
  return_pickup_at: string | null;
  return_ride_id: number | null;
  /** Eager-loaded on GET /rides/:id: the split return leg, if any. */
  return_ride?: Ride | null;
  /** Eager-loaded on GET /rides/:id: the outbound ride, when this is a return leg. */
  outbound_ride?: Ride | null;
  // Present on every occurrence of a recurring series; null for a one-off ride.
  series_key?: string | null;
  series_label?: string | null;
  occurrence_index?: number | null;
  recurrence?: RecurrenceRule | null;
  /** Only on the create response: how many rides the series expanded into. */
  series_size?: number;
  active_assignment?: Assignment | null;
  assignments?: Assignment[];
  /** Driver home → pickup → drop-off → home, miles; null until a driver with a home base is assigned. */
  total_distance_miles?: number | null;
  /** Distance accumulated from accurate GPS samples during the active trip. */
  gps_distance_miles?: number | null;
  /** When the driver attested this trip in their monthly report; null until attested. */
  attested_at?: string | null;
  /** Report rows: true when the server says this ride may be attested. */
  is_attestable?: boolean;
  /** Report rows: true when this ride is the split return leg of a roundtrip. */
  is_return_leg?: boolean;
  /** Support Team users associated with this ride (on detail/submission responses). */
  support_users?: SupportUser[];
  /** IDs echoed by ride write endpoints, when supplied by the caller. */
  support_user_ids?: number[];
}
export interface RideEvent {
  id: number; from_status_id: number | null; to_status_id: number;
  toStatus?: RideStatus; actor?: User | null; metadata?: Record<string, unknown> | null;
  created_at: string;
}
