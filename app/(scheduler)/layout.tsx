import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getSession } from "@/lib/auth";
import { apiFetch, type TenantResponse } from "@/lib/api";
import { NavLinks, type NavLink } from "@/components/ui/NavLinks";
import { Logo } from "@/components/ui/Logo";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { getDriverSafetyStatus } from "@/lib/safetyStatus";

// Scheduler shell: navy brand rail on desktop, white tab bar on mobile.
// Drivers are sent to /driver; Support Team gets a minimal submission shell.
const LINKS: NavLink[] = [
  { href: "/agency-dashboard", label: "Agency Dashboard" },
  { href: "/dashboard", label: " Dispatch Board" },
  { href: "/active-rides", label: "Active Rides" },
  { href: "/rides/new", label: "New ride" },
  { href: "/drivers", label: "Drivers" },
  { href: "/reports", label: "Reports" },
  { href: "/attested-rides", label: "Attested Rides" },
];
const DISPATCH_ROLES = ["supervisor", "admin", "scheduler"];
const MANAGEMENT_ROLES = ["supervisor", "admin"];

export default async function SchedulerLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Temporary/force-reset passwords unlock only at the change-password page.
  if (user.must_change_password) redirect("/password/change");
  // Platform admins have a separate console; the agency rail is not theirs.
  if (user.is_platform_admin) redirect("/platform/dashboard");
  if (user.role.name === "driver") {
    const safety = await getDriverSafetyStatus();
    redirect(safety?.blocked ? "/driver/safety" : "/driver");
  }

  // Tenant name for display plus the gate on Support Team ride creation.
  const role = user.role.name;
  const session = await getSession();
  let tenantName = "";
  let allowSupportSubmission = false;
  let agencyOwnsFleet = false;
  let supportSubmissionCount = 0;
  if (session) {
    try {
      const tenantRes = await apiFetch<TenantResponse>("/tenant", session);
      tenantName = tenantRes.name ?? "";
      allowSupportSubmission = tenantRes.settings?.allow_support_team_ride_submission === true;
      agencyOwnsFleet = tenantRes.settings?.agency_owns_fleet === true;
    } catch {}
    if (allowSupportSubmission && DISPATCH_ROLES.includes(role)) {
      try {
        const count = await apiFetch<{ count: number }>("/rides/support-submissions/count", session);
        supportSubmissionCount = count.count;
      } catch {}
    }
  }

  let links: NavLink[];
  if (role === "support_team") {
    links = [{ href: "/support-team", label: "My Rides" }];
    if (allowSupportSubmission) links.push({ href: "/rides/new", label: "Submit a Ride" });
  } else {
    links = [...LINKS];
    if (agencyOwnsFleet && DISPATCH_ROLES.includes(role)) {
      const driversIndex = links.findIndex((l) => l.href === "/drivers");
      links.splice(driversIndex + 1, 0, { href: "/fleet", label: "Fleet" });
    }
    if (allowSupportSubmission && DISPATCH_ROLES.includes(role)) {
      links.push({
        href: "/support-team-submissions",
        label: "Support Team Submissions",
        badge: supportSubmissionCount,
      });
    }
    // Team and Settings are management surfaces for supervisors/admins.
    if (MANAGEMENT_ROLES.includes(role)) {
      links.push({ href: "/team", label: "Team" });
      links.push({ href: "/settings", label: "Settings" });
    }
  }
  links.push({ href: "/password/change", label: "Change password" });
  const homeHref = links[0]?.href ?? "/dashboard";

  return (
    <div className="min-h-dvh lg:flex">
      <header className="border-b border-line bg-card lg:hidden print:hidden">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Logo height={28} priority />
          <span className="truncate text-sm font-semibold text-ink-500">{user.name}</span>
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </div>
        <nav aria-label="Scheduler" className="flex gap-1 overflow-x-auto p-2">
          <NavLinks links={links} variant="tabs" />
        </nav>
      </header>

      <aside className="bg-brand-gradient hidden w-64 shrink-0 flex-col p-4 lg:flex print:hidden">
        <Link href={homeHref} className="flex items-center gap-3 rounded-xl px-2 py-1">
          <Logo variant="mark" height={40} plated priority />
          <span className="text-lg font-bold tracking-tight text-white">CivicRide</span>
          {tenantName && (
            <span className="text-xs font-medium text-white/70 truncate max-w-[100px] ml-1">{tenantName}</span>
          )}
        </Link>

        <div className="mt-4 flex items-center justify-between gap-2 px-2">
          <p className="truncate text-sm text-white/70">{user.name}</p>
          <NotificationBell onBrand align="left" />
        </div>

        <nav aria-label="Scheduler" className="mt-4 space-y-1">
          <NavLinks links={links} />
        </nav>

        <div className="mt-2 px-2">
          <LogoutButton variant="onBrand" className="w-full" />
        </div>
      </aside>

      <main className="flex-1 p-4 lg:p-6 print:p-0">{children}</main>
    </div>
  );
}
