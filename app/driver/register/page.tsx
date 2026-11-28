"use client";

import { useState, useEffect, type FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { HomeAddressAutocomplete } from "@/components/ui/HomeAddressAutocomplete";
import { useAddressLookup } from "@/lib/address-lookup";

export default function DriverRegisterPage() {
  const home = useAddressLookup();
  const [agencyId, setAgencyId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agencies, setAgencies] = useState<
    { id: number; name: string; slug: string }[]
  >([]);
  const [loadingAgencies, setLoadingAgencies] = useState(true);

  useEffect(() => {
    async function fetchAgencies() {
      try {
        const res = await fetch("/api/agencies", {
          credentials: "include",
          headers: { "X-Tenant": "" },
        });
        if (!res.ok) throw new Error("Failed to fetch agencies");
        const data = await res.json();
        setAgencies(Array.isArray(data) ? data : (data.data ?? []));
      } catch {
        setError("Could not load agencies.");
      } finally {
        setLoadingAgencies(false);
      }
    }
    fetchAgencies();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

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

    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const payload = {
      name: String(raw.name ?? ""),
      email: String(raw.email ?? ""),
      phone: String(raw.phone ?? "") || null,
      home_address: home.address.trim(),
      home_lat: coordinates.lat,
      home_lng: coordinates.lng,
      vehicle_make: String(raw.vehicle_make ?? ""),
      vehicle_model: String(raw.vehicle_model ?? ""),
      vehicle_year: raw.vehicle_year ? Number(raw.vehicle_year) : null,
      vehicle_color: String(raw.vehicle_color ?? ""),
      vehicle_plate: String(raw.vehicle_plate ?? ""),
      seats: Number(raw.seats || 1),
      license_number: String(raw.license_number ?? ""),
      license_expiry: String(raw.license_expiry ?? ""),
      onboarding_status: String(raw.onboarding_status ?? "pending"),
      agency_id: agencyId,
    };

    try {
      const res = await fetch("/api/v1/drivers", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-Tenant": "" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const message = body.message ?? Object.values(body.errors ?? {}).flat()[0];
        throw new Error(message ?? "Failed to create driver account.");
      }
      window.location.href = "/login";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create driver account. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-md">
      <h1 className="text-2xl font-bold mb-6">Driver Registration</h1>

      <form onSubmit={handleSubmit}>
        <Input name="name" label="Full name" defaultValue="" required />
        <Input name="email" label="Email" type="email" defaultValue="" required />
        <Input name="phone" label="Phone" defaultValue="" />
        <HomeAddressAutocomplete
          address={home.address}
          lat={home.lat}
          lng={home.lng}
          status={home.status}
          onChange={home.change}
          onSelect={home.select}
          onBlur={home.geocodeOnBlur}
        />
        <Input name="vehicle_make" label="Make" defaultValue="" />
        <Input name="vehicle_model" label="Model" defaultValue="" />
        <Input name="vehicle_year" type="number" step="any" label="Year" defaultValue="" />
        <Input name="vehicle_color" label="Color" defaultValue="" />
        <Input name="vehicle_plate" label="Plate" defaultValue="" />
        <Input name="seats" type="number" step="1" label="Seats" defaultValue="1" />
        <Input name="license_number" label="License number" defaultValue="" />
        <Input name="license_expiry" type="date" label="License expiry" defaultValue="" />
        <Input name="onboarding_status" label="Onboarding status" defaultValue="pending" />

        <div className="mt-4">
          <p className="text-sm text-ink-500">Agency</p>
          <select
            value={agencyId ?? ""}
            onChange={(e) => {
              const value = e.target.value;
              setAgencyId(value ? Number(value) : null);
            }}
          >
            <option value="">Select an agency</option>
            {agencies.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.name} {a.slug ? `(${a.slug})` : ""}
              </option>
            ))}
          </select>
        </div>

        {loadingAgencies && <p className="text-sm text-ink-500 mt-2">Loading agencies…</p>}
        {error && <p role="alert" className="text-sm font-medium text-brand-700 mt-2">{error}</p>}

        <Button type="submit" className="w-full" loading={saving}>
          {saving ? "Creating…" : "Register"}
        </Button>
      </form>
    </div>
  );
}
