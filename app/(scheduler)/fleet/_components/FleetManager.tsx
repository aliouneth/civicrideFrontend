"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { VehicleMakeModelFields } from "@/components/ui/VehicleMakeModelFields";
import { apiFromBrowser, ApiErrorResponse, vehicleLabel, type Vehicle } from "@/lib/api";

const TYPE_OPTIONS = [
  { value: "sedan", label: "Sedan" },
  { value: "suv", label: "SUV" },
  { value: "van", label: "Van" },
  { value: "wheelchair_accessible", label: "Wheelchair accessible" },
  { value: "other", label: "Other" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "Active — assignable" },
  { value: "maintenance", label: "Maintenance — not assignable" },
  { value: "retired", label: "Retired" },
];

const STATUS_STYLES: Record<string, string> = {
  active: "border-transparent bg-ok-bg text-ok-fg",
  maintenance: "border-transparent bg-warn-bg text-warn-fg",
  retired: "border-transparent bg-paper text-ink-500",
};

function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof ApiErrorResponse) {
    return e.body.errors
      ? Object.values(e.body.errors).flat().join(" ")
      : e.body.message || fallback;
  }
  return e instanceof Error ? e.message : fallback;
}

export function FleetManager({ vehicles }: { vehicles: Vehicle[] }) {
  const router = useRouter();
  const [createKey, setCreateKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(vehicle: Vehicle) {
    if (!window.confirm(`Delete ${vehicleLabel(vehicle)}?`)) return;

    setDeletingId(vehicle.id);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new ApiErrorResponse(res.status, body);
      }
      if (editing?.id === vehicle.id) setEditing(null);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "Could not delete vehicle."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-lg border border-line bg-bad-bg px-4 py-3 text-sm font-medium text-bad-fg">
          {error}
        </p>
      )}

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Add a vehicle</h2>
            <p className="mt-1 text-sm text-ink-500">
              Only active vehicles can be assigned to a driver.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={createOpen}
            aria-controls="add-vehicle-panel"
            onClick={() => setCreateOpen((open) => !open)}
          >
            {createOpen ? "Hide form" : "Add a vehicle"}
          </Button>
        </div>
        {createOpen && (
          <div id="add-vehicle-panel" className="mt-4">
            <VehicleForm
              key={createKey}
              title="Add vehicle"
              submitLabel="Add vehicle"
              onSaved={() => {
                setError(null);
                setCreateKey((key) => key + 1);
                router.refresh();
              }}
            />
          </div>
        )}
      </Card>

      {vehicles.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm font-semibold text-ink-900">No vehicles yet</p>
          <p className="mt-1 text-sm text-ink-500">
            Add your agency&apos;s first vehicle above.
          </p>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-paper text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3 text-left font-semibold">Vehicle</th>
                  <th className="px-4 py-3 text-left font-semibold">Details</th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-left font-semibold">Assigned driver</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => {
                  const driver = vehicle.drivers?.[0]?.user;
                  return (
                    <tr key={vehicle.id} className="border-t border-line align-top">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">{vehicleLabel(vehicle)}</p>
                        <p className="text-xs text-ink-500">
                          {TYPE_OPTIONS.find((t) => t.value === vehicle.type)?.label ?? vehicle.type}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">
                          {vehicle.year} · {vehicle.color} · {vehicle.seats} seats
                        </p>
                        <p className="text-xs text-ink-500">
                          {vehicle.insurance_expiry ? `Insurance ${vehicle.insurance_expiry.slice(0, 10)}` : "No insurance expiry"}
                          {vehicle.registration_expiry ? ` · Registration ${vehicle.registration_expiry.slice(0, 10)}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={STATUS_STYLES[vehicle.status] ?? STATUS_STYLES.retired}>
                          {vehicle.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {driver ? (
                          <span className="font-medium text-ink-900">{driver.name}</span>
                        ) : (
                          <span className="text-ink-500">Unassigned</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="ghost"
                            className="min-h-[38px] px-3 text-sm"
                            onClick={() => setEditing(editing?.id === vehicle.id ? null : vehicle)}
                          >
                            {editing?.id === vehicle.id ? "Close" : "Edit"}
                          </Button>
                          <Button
                            variant="dangerOutline"
                            className="min-h-[38px] px-3 text-sm"
                            loading={deletingId === vehicle.id}
                            onClick={() => void remove(vehicle)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Edit {vehicleLabel(editing)}</h2>
          <div className="mt-4">
            <VehicleForm
              key={editing.id}
              vehicle={editing}
              title="Edit vehicle"
              submitLabel="Save changes"
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setError(null);
                setEditing(null);
                router.refresh();
              }}
            />
          </div>
        </Card>
      )}
    </div>
  );
}

function VehicleForm({
  vehicle,
  title,
  submitLabel,
  onSaved,
  onCancel,
}: {
  vehicle?: Vehicle;
  title: string;
  submitLabel: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const nullable = (key: string) => text(key) || null;
    const number = (key: string) => (text(key) === "" ? null : Number(text(key)));

    const body = {
      label: nullable("label"),
      make: text("make"),
      model: text("model"),
      year: number("year"),
      color: text("color"),
      plate: text("plate"),
      seats: number("seats") ?? 4,
      type: text("type") || "sedan",
      status: text("status") || "active",
      insurance_expiry: nullable("insurance_expiry"),
      registration_expiry: nullable("registration_expiry"),
      notes: nullable("notes"),
    };

    try {
      await apiFromBrowser<Vehicle>(vehicle ? `/vehicles/${vehicle.id}` : "/vehicles", {
        method: vehicle ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      onSaved();
    } catch (e) {
      setError(errorMessage(e, `Could not save vehicle.`));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} aria-label={title} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Input name="label" label="Label (optional)" defaultValue={vehicle?.label ?? ""} hint="e.g. Van 3" />
        <VehicleMakeModelFields
          makeName="make"
          modelName="model"
          defaultMake={vehicle?.make ?? ""}
          defaultModel={vehicle?.model ?? ""}
          required
        />
        <Input name="year" label="Year" type="number" min={1990} max={new Date().getFullYear() + 1} defaultValue={vehicle?.year ?? ""} required />
        <Input name="color" label="Color" defaultValue={vehicle?.color ?? ""} required />
        <Input name="plate" label="Plate" defaultValue={vehicle?.plate ?? ""} required />
        <Input name="seats" label="Seats" type="number" min={1} max={30} defaultValue={vehicle?.seats ?? 4} />
        <Select name="type" label="Type" options={TYPE_OPTIONS} defaultValue={vehicle?.type ?? "sedan"} />
        <Select name="status" label="Status" options={STATUS_OPTIONS} defaultValue={vehicle?.status ?? "active"} />
        <Input name="insurance_expiry" label="Insurance expiry" type="date" defaultValue={vehicle?.insurance_expiry?.slice(0, 10) ?? ""} />
        <Input name="registration_expiry" label="Registration expiry" type="date" defaultValue={vehicle?.registration_expiry?.slice(0, 10) ?? ""} />
        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="vehicle-notes" className="mb-1 block text-sm font-semibold">Notes</label>
          <textarea
            id="vehicle-notes"
            name="notes"
            rows={2}
            defaultValue={vehicle?.notes ?? ""}
            className="w-full rounded-lg border border-line bg-card px-3 py-2 text-base"
          />
        </div>
      </div>

      {error && <p role="alert" className="text-sm font-medium text-bad-fg">{error}</p>}

      <div className="flex gap-3">
        <Button type="submit" loading={saving}>{submitLabel}</Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
