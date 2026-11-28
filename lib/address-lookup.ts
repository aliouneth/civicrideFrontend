"use client";

import { useRef, useState } from "react";

export interface AddressCoordinates {
  lat: number;
  lng: number;
}

export interface AddressLookupInitial {
  address?: string | null;
  lat?: string | number | null;
  lng?: string | number | null;
}

/** Provider/network failure: distinct from "no match for this address". */
export class GeocodingUnavailable extends Error {}

/** Resolve an address through the server-side proxy (no browser Mapbox token). */
export async function geocodeAddress(address: string): Promise<AddressCoordinates | null> {
  if (!address.trim()) return null;

  let response: Response;
  try {
    response = await fetch(`/api/geocode?q=${encodeURIComponent(address)}`);
  } catch {
    return null;
  }

  if (response.status === 503) throw new GeocodingUnavailable();
  if (!response.ok) return null;

  try {
    const data: unknown = await response.json();
    if (data && typeof data === "object") {
      const { lat, lng } = data as { lat?: unknown; lng?: unknown };
      if (typeof lat === "number" && typeof lng === "number"
        && Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
  } catch {
    // Malformed response: treat as no match rather than an outage.
  }

  return null;
}

function coordinateText(value: string | number | null | undefined): string {
  if (value == null || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : "";
}

function unavailableMessage(error: unknown): string {
  return error instanceof GeocodingUnavailable
    ? "Address lookup is temporarily unavailable. Try again shortly."
    : "Could not look up coordinates. Try again.";
}

/**
 * Shared address state for forms that need a home address and its coordinates.
 * Suggestions come from /api/geocode/suggest; a typed address is geocoded on
 * blur and again at submit so an unselected suggestion still gets coordinates.
 */
export function useAddressLookup(initial: AddressLookupInitial = {}) {
  const initialAddress = initial.address ?? "";
  const [address, setAddress] = useState(initialAddress);
  const [lat, setLat] = useState(coordinateText(initial.lat));
  const [lng, setLng] = useState(coordinateText(initial.lng));
  const [status, setStatus] = useState("");

  const initialLat = coordinateText(initial.lat);
  const initialLng = coordinateText(initial.lng);
  const resolved = useRef<string | undefined>(
    initialAddress.trim() && initialLat && initialLng ? initialAddress.trim() : undefined,
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sequence = useRef(0);

  function change(value: string) {
    // Cancel any in-flight blur lookup for the previous text.
    sequence.current += 1;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    resolved.current = undefined;
    setAddress(value);
    setLat("");
    setLng("");
    setStatus("");
  }

  function select(suggestion: { label: string; lat: number; lng: number }) {
    sequence.current += 1;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    resolved.current = suggestion.label;
    setAddress(suggestion.label);
    setLat(String(suggestion.lat));
    setLng(String(suggestion.lng));
    setStatus("");
  }

  function geocodeOnBlur(value: string) {
    const trimmed = value.trim();
    if (resolved.current === trimmed || !trimmed) return;

    if (timer.current) clearTimeout(timer.current);
    const current = ++sequence.current;
    timer.current = setTimeout(async () => {
      timer.current = null;
      try {
        const coordinates = await geocodeAddress(trimmed);
        if (sequence.current !== current) return;
        if (coordinates) {
          resolved.current = trimmed;
          setLat(String(coordinates.lat));
          setLng(String(coordinates.lng));
          setStatus("");
        } else {
          setStatus("Could not find this address. Check it and try again.");
        }
      } catch (error) {
        if (sequence.current !== current) return;
        setStatus(unavailableMessage(error));
      }
    }, 500);
  }

  function changeLat(value: string) {
    sequence.current += 1;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setLat(value);
  }

  function changeLng(value: string) {
    sequence.current += 1;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setLng(value);
  }

  async function resolve(): Promise<AddressCoordinates | null> {
    const trimmed = address.trim();
    if (!trimmed) return null;

    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    if (resolved.current === trimmed) {
      const savedLat = Number(lat);
      const savedLng = Number(lng);
      if (Number.isFinite(savedLat) && Number.isFinite(savedLng)) {
        return { lat: savedLat, lng: savedLng };
      }
    }

    try {
      const coordinates = await geocodeAddress(trimmed);
      if (coordinates) {
        resolved.current = trimmed;
        setLat(String(coordinates.lat));
        setLng(String(coordinates.lng));
        setStatus("");
      }
      return coordinates;
    } catch (error) {
      setStatus(unavailableMessage(error));
      return null;
    }
  }

  return {
    address,
    lat,
    lng,
    status,
    change,
    select,
    geocodeOnBlur,
    changeLat,
    changeLng,
    resolve,
  };
}
