import { cookies } from "next/headers";
import { apiFetch, type User } from "./api";
import { normalizeTimezone, TIMEZONE_COOKIE } from "./timezone";

// Server-side session: token + tenant live in httpOnly cookies (set by
// POST /api/auth/session at login). The zone is the user's own, written by
// <TimezoneSync />; client components never see the token.
export async function getSession(): Promise<{ token: string; tenant: string; timezone: string } | null> {
  const store = await cookies();
  const token = store.get("cr_token")?.value;
  if (!token) return null;

  const tenant = store.get("cr_tenant")?.value ?? "";
  const zone = store.get(TIMEZONE_COOKIE)?.value;

  return { token, tenant, timezone: normalizeTimezone(zone) ?? "UTC" };
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  try {
    return await apiFetch<User>("/auth/me", session);
  } catch {
    return null;
  }
}

export function roleHome(user: Pick<User, "role" | "is_platform_admin">): string {
  // Platform admins never belong to an agency workspace, even though their
  // role record is attached to one for permission inheritance.
  if (user.is_platform_admin) return "/platform/dashboard";

  // Support staff submit rides for review; drivers live in the mobile shell.
  const role = user.role.name;
  if (role === "driver") return "/driver";
  if (role === "support_team") return "/support-team";
  return "/dashboard";
}
