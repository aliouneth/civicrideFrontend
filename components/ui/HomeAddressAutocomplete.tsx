"use client";

import { AddressAutocomplete, type AddressSuggestion } from "./AddressAutocomplete";
import { Input } from "./Input";

interface Props {
  address: string;
  lat: string;
  lng: string;
  status: string;
  onChange: (value: string) => void;
  onSelect: (suggestion: AddressSuggestion) => void;
  onBlur: (value: string) => void;
  error?: string;
  label?: string;
  className?: string;
  /** Keep the coordinates editable on screens that already exposed them. */
  showCoordinates?: boolean;
  onLatChange?: (value: string) => void;
  onLngChange?: (value: string) => void;
}

/** Driver home-base address field with the same lookup behavior as ride addresses. */
export function HomeAddressAutocomplete({
  address,
  lat,
  lng,
  status,
  onChange,
  onSelect,
  onBlur,
  error,
  label = "Home address",
  className = "",
  showCoordinates = false,
  onLatChange,
  onLngChange,
}: Props) {
  return (
    <div className={className}>
      <AddressAutocomplete
        name="home_address"
        label={label}
        value={address}
        onChange={onChange}
        onSelect={onSelect}
        onBlur={onBlur}
        error={error}
        required
      />
      {status && <p role="status" className="mt-1 text-xs text-ink-500">{status}</p>}
      {showCoordinates ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            name="home_lat"
            label="Latitude"
            type="number"
            step="any"
            value={lat}
            onChange={(event) => onLatChange?.(event.target.value)}
          />
          <Input
            name="home_lng"
            label="Longitude"
            type="number"
            step="any"
            value={lng}
            onChange={(event) => onLngChange?.(event.target.value)}
          />
        </div>
      ) : (
        <>
          <input type="hidden" name="home_lat" value={lat} />
          <input type="hidden" name="home_lng" value={lng} />
        </>
      )}
    </div>
  );
}
