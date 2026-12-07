"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { VehicleMakeModelFields } from "@/components/ui/VehicleMakeModelFields";
import { HomeAddressAutocomplete } from "@/components/ui/HomeAddressAutocomplete";
import { useAddressLookup } from "@/lib/address-lookup";

const STATUS_OPTIONS = [
  { value: "approved", label: "Approved — can be assigned rides" },
  { value: "pending", label: "Pending — finish onboarding later" },
];

interface CreatedDriver {
  email: string;
  temporaryPassword: string;
}

export function AddDriverForm({ agencyOwnsFleet = false }: { agencyOwnsFleet?: boolean }) {
  const router = useRouter();
  const home = useAddressLookup();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedDriver | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    // Capture the form before awaiting: React clears currentTarget once the
    // synchronous part of the event handler ends.
    const formElement = event.currentTarget;

    if (!home.address.trim()) {
      setError("Home address is required.");
      setSaving(false);
      return;
    }

    const coordinates = await home.resolve();
    if (!coordinates) {
      setError("Could not find coordinates for the home address. Check it and try again.");
      setSaving(false);
      return;
    }

    const form = new FormData(formElement);
    const text = (key: string) => String(form.get(key) ?? "").trim() || null;
    const number = (key: string) => {
      const raw = form.get(key);
      return raw && raw !== "" ? Number(raw) : null;
    };
    const email = text("email") ?? "";

    const body = {
      name: text("name"),
      email,
      phone: text("phone"),
      home_address: home.address.trim(),
      home_lat: coordinates.lat,
      home_lng: coordinates.lng,
      license_number: text("license_number"),
      license_expiry: text("license_expiry"),
      vehicle_make: text("vehicle_make"),
      vehicle_model: text("vehicle_model"),
      vehicle_year: number("vehicle_year"),
      vehicle_color: text("vehicle_color"),
      vehicle_plate: text("vehicle_plate"),
      seats: number("seats"),
      onboarding_status: String(form.get("onboarding_status") ?? "approved"),
    };

    try {
      const response = await fetch("/api/drivers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const details = (data as { errors?: Record<string, string[]>; message?: string }).errors;
        const message = details
          ? Object.values(details).flat().join(" ")
          : (data as { message?: string }).message ?? "Could not add driver.";
        throw new Error(message);
      }

      setCreated({
        email,
        temporaryPassword: String((data as { temporary_password?: string }).temporary_password ?? ""),
      });
      setCopied(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add driver.");
    } finally {
      setSaving(false);
    }
  }

  async function copyPassword() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (created) {
    return (
      <Card className="max-w-2xl p-6">
        <h2 className="text-lg font-bold text-ink-900">Driver added</h2>
        <p className="mt-1 text-sm text-ink-500">
          Give these sign-in details to the driver. The password is shown once and must be
          changed at first login.
        </p>

        <dl className="mt-4 space-y-3 rounded-xl border border-line bg-paper p-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">Email</dt>
            <dd className="mt-0.5 break-all font-mono text-sm text-ink-900">{created.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              Temporary password
            </dt>
            <dd className="mt-0.5 break-all font-mono text-sm text-ink-900">
              {created.temporaryPassword}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="button" variant="ghost" onClick={copyPassword}>
            {copied ? "Copied" : "Copy password"}
          </Button>
          <Link
            href="/drivers/new"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors duration-200 ease-out hover:bg-brand-700"
          >
            Add another driver
          </Link>
          <Link
            href="/drivers"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-line bg-card px-4 text-sm font-semibold text-ink-900 transition-colors duration-200 ease-out hover:bg-paper"
          >
            Back to drivers
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input name="name" label="Full name" autoComplete="off" required />
          <Input name="email" label="Email" type="email" autoComplete="off" required />
        </div>

        <Input name="phone" label="Phone" type="tel" autoComplete="off" />

        <HomeAddressAutocomplete
          address={home.address}
          lat={home.lat}
          lng={home.lng}
          status={home.status}
          onChange={home.change}
          onSelect={home.select}
          onBlur={home.geocodeOnBlur}
          label="Home base address"
        />

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Vehicle</legend>
          <p className="text-sm text-ink-500">
            {agencyOwnsFleet
              ? "Optional — you can assign an agency fleet vehicle later."
              : "Optional now; the driver can add their own car later."}
          </p>
          <div className="grid grid-cols-4 gap-3">
            <VehicleMakeModelFields />
            <Input name="vehicle_year" label="Year" type="number" min={1990} max={2030} />
            <Input name="vehicle_color" label="Color" />
            <Input name="vehicle_plate" label="Plate" />
            <Input name="seats" label="Seats" type="number" min={1} max={30} defaultValue="4" />
          </div>
        </fieldset>

        <div className="grid grid-cols-4 gap-3">
          <Input name="license_number" label="License number" />
          <Input name="license_expiry" label="License expiry" type="date" />
        </div>

        <Select
          name="onboarding_status"
          label="Onboarding status"
          options={STATUS_OPTIONS}
          defaultValue="approved"
        />

        {error && (
          <p role="alert" className="rounded-lg border border-line bg-bad-bg px-4 py-3 text-sm font-medium text-bad-fg">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={saving}>
            {saving ? "Adding…" : "Add driver"}
          </Button>
          <Link
            href="/drivers"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 text-sm font-semibold text-brand-700 hover:underline"
          >
            Cancel
          </Link>
        </div>
      </form>
    </Card>
  );
}
