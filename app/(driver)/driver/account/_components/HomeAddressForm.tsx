"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { HomeAddressAutocomplete } from "@/components/ui/HomeAddressAutocomplete";
import { useAddressLookup } from "@/lib/address-lookup";

interface HomeBase {
  home_address: string | null;
  home_lat: number | null;
  home_lng: number | null;
}

// Home base drives total ride mileage (home → pickup → drop-off → home).
export function HomeAddressForm({ initial }: { initial: HomeBase }) {
  const router = useRouter();
  const home = useAddressLookup({
    address: initial.home_address,
    lat: initial.home_lat,
    lng: initial.home_lng,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);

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

    try {
      const res = await fetch("/api/drivers/me/home", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          home_address: home.address.trim(),
          home_lat: coordinates.lat,
          home_lng: coordinates.lng,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? Object.values(body.errors ?? {}).flat()[0] as string ?? "Could not save your home address.");
      }
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <HomeAddressAutocomplete
        address={home.address}
        lat={home.lat}
        lng={home.lng}
        status={home.status}
        onChange={home.change}
        onSelect={home.select}
        onBlur={home.geocodeOnBlur}
        showCoordinates
        onLatChange={(value) => {
          home.changeLat(value);
        }}
        onLngChange={(value) => {
          home.changeLng(value);
        }}
      />
      {error && <p role="alert" className="text-sm font-medium text-bad-fg">{error}</p>}
      {saved && <p role="status" className="text-sm font-medium text-brand-700">Home address saved.</p>}
      <Button onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save home address"}
      </Button>
    </div>
  );
}
