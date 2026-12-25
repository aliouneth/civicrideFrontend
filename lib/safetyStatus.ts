import { apiFetch } from "./api";
import { getSession } from "./auth";
import type { SafetyStatus } from "./safety";

/** Server-side safety status for route guards (Server Components only). */
export async function getDriverSafetyStatus(): Promise<SafetyStatus | null> {
  const session = await getSession();
  if (!session) return null;
  try {
    return await apiFetch<SafetyStatus>("/driver/safety-status", session);
  } catch {
    // Fail closed: if the status cannot be read, treat the driver as blocked.
    return {
      hasPassedToday: false,
      openDefects: [],
      requiresResolution: false,
      requiresInspection: true,
      blocked: true,
      passed_at: null,
      timezone: session.timezone,
    };
  }
}
