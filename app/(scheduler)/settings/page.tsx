"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFromBrowser, type TenantResponse, type User } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";

const MANAGEMENT_ROLES = ["supervisor", "admin"];

export default function AgencySettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [allowSubmission, setAllowSubmission] = useState(false);
  const [allowSelfAssignment, setAllowSelfAssignment] = useState(false);
  const [ownsFleet, setOwnsFleet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [user, tenant] = await Promise.all([
          apiFromBrowser<User>("/auth/me"),
          apiFromBrowser<TenantResponse>("/tenant"),
        ]);
        if (cancelled) return;
        if (!MANAGEMENT_ROLES.includes(user.role?.name ?? "")) {
          router.replace("/dashboard");
          return;
        }
        setAllowed(true);
        setAllowSubmission(tenant.settings?.allow_support_team_ride_submission === true);
        setAllowSelfAssignment(tenant.settings?.allow_driver_self_assignment === true);
        setOwnsFleet(tenant.settings?.agency_owns_fleet === true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load agency settings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await apiFromBrowser<TenantResponse>("/tenant/settings", {
        method: "PATCH",
        body: JSON.stringify({
          allow_support_team_ride_submission: allowSubmission,
          allow_driver_self_assignment: allowSelfAssignment,
          agency_owns_fleet: ownsFleet,
        }),
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save agency settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-ink-500">Loading settings…</p>;
  }
  if (!allowed) return null;

  return (
    <div>
      <h1 className="text-2xl font-bold">Agency settings</h1>
      <p className="mt-1 text-sm text-ink-500">
        Control how drivers and agency staff can interact with the dispatch workflow.
      </p>

      <Card className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Drivers</h2>
        <div className="mt-4">
          <Checkbox
            name="allow_driver_self_assignment"
            label="Allow drivers to self-assign available rides?"
            checked={allowSelfAssignment}
            onChange={(e) => { setAllowSelfAssignment(e.target.checked); setSaved(false); }}
          />
          <p className="mt-2 text-sm text-ink-500">
            When enabled, approved drivers can claim unassigned rides from the available-rides list.
          </p>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Support Team</h2>
        <div className="mt-4">
          <Checkbox
            name="allow_support_team_ride_submission"
            label="Allow Support Team to create rides?"
            checked={allowSubmission}
            onChange={(e) => { setAllowSubmission(e.target.checked); setSaved(false); }}
          />
          <p className="mt-2 text-sm text-ink-500">
            When enabled, Support Team users can submit rides that dispatch reviews before assignment.
          </p>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Fleet</h2>
        <div className="mt-4">
          <Checkbox
            name="agency_owns_fleet"
            label="Our agency owns vehicles for drivers?"
            checked={ownsFleet}
            onChange={(e) => { setOwnsFleet(e.target.checked); setSaved(false); }}
          />
          <p className="mt-2 text-sm text-ink-500">
            When enabled, you can manage agency vehicles and assign one to each driver. Drivers
            without an agency vehicle keep using their own car.
          </p>
        </div>
      </Card>

      {saved && <p role="status" className="mt-4 text-sm font-medium text-ok-fg">Settings saved.</p>}
      {error && <p role="alert" className="mt-4 text-sm font-medium text-bad-fg">{error}</p>}

      <div className="mt-6">
        <Button onClick={() => void save()} loading={saving} variant="accent">Save settings</Button>
      </div>
    </div>
  );
}
