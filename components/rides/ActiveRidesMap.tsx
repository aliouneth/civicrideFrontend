"use client";

import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { statusMeta } from "@/lib/ride-status";
import type { ActiveDriverLocation } from "./LiveDriverLocations";

type Props = {
  locations: ActiveDriverLocation[];
  selectedRideId: number | null;
  onSelect: (rideId: number) => void;
  expanded?: boolean;
};

const DEFAULT_CENTER: [number, number] = [44.5, -89.5]; // Wisconsin-ish fallback
const DEFAULT_ZOOM = 7;

function markerIcon(active: boolean): L.DivIcon {
  const color = active ? "#CE1824" : "#014B9A";
  const ring = active ? "#FBC9CD" : "#C0D5EC";
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};border:3px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;">&#9679;</div>`,
  });
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const fittedKey = useRef<string>("");
  // Only auto-fit when the set of rides/points materially changes (not every GPS tick),
  // so we don't fight the user's pan/zoom during refreshes.
  const key = points
    .map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`)
    .sort()
    .join("|");
  useEffect(() => {
    if (points.length === 0 || key === fittedKey.current) return;
    fittedKey.current = key;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points.map((p) => L.latLng(p[0], p[1])));
    map.fitBounds(bounds.pad(0.25), { animate: true, maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function FocusSelected({
  locations,
  selectedRideId,
}: {
  locations: ActiveDriverLocation[];
  selectedRideId: number | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (selectedRideId == null) return;
    const target = locations.find(
      (l) => l.ride_id === selectedRideId && l.latitude != null && l.longitude != null,
    );
    if (!target) return;
    map.setView([Number(target.latitude), Number(target.longitude)], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [selectedRideId, locations, map]);
  return null;
}

function ResizeOnExpand({ expanded }: { expanded: boolean }) {
  const map = useMap();
  useEffect(() => {
    // Wait for the container CSS height transition/layout to settle, then recalc tiles.
    const t = window.setTimeout(() => map.invalidateSize(), 50);
    return () => window.clearTimeout(t);
  }, [expanded, map]);
  return null;
}

export default function ActiveRidesMap({ locations, selectedRideId, onSelect, expanded = false }: Props) {
  const plotted = useMemo(
    () => locations.filter((l) => l.latitude != null && l.longitude != null),
    [locations],
  );
  const points = useMemo(
    () => plotted.map((l) => [Number(l.latitude), Number(l.longitude)] as [number, number]),
    [plotted],
  );

  const height = expanded ? 960 : 480;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-card">
      <MapContainer
        center={points[0] ?? DEFAULT_CENTER}
        zoom={points[0] ? 12 : DEFAULT_ZOOM}
        scrollWheelZoom
        style={{ height, width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={points} />
        <FocusSelected locations={locations} selectedRideId={selectedRideId} />
        <ResizeOnExpand expanded={expanded} />
        {plotted.map((loc) => {
          const active = loc.ride_id === selectedRideId;
          const meta = statusMeta(loc.status);
          return (
            <Marker
              key={loc.ride_id}
              position={[Number(loc.latitude), Number(loc.longitude)]}
              icon={markerIcon(active)}
              eventHandlers={{ click: () => onSelect(loc.ride_id) }}
            >
              <Popup>
                <div className="min-w-[180px] text-sm">
                  <p className="font-semibold">{loc.driver_name}</p>
                  <p className="mt-0.5 text-xs text-gray-600">
                    Ride #{loc.ride_id} · {meta.label}
                  </p>
                  {loc.vehicle_label && (
                    <p className="mt-0.5 text-xs text-gray-700">
                      Vehicle: {loc.vehicle_label}
                      {loc.vehicle_plate ? ` (${loc.vehicle_plate})` : ""}
                    </p>
                  )}
                  <p className="mt-1 text-xs">
                    <span className="font-medium">From:</span> {loc.pickup_address}
                  </p>
                  <p className="text-xs">
                    <span className="font-medium">To:</span> {loc.dropoff_address}
                  </p>
                  {loc.recorded_at && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      Last update: {new Date(loc.recorded_at).toLocaleTimeString()}
                      {loc.accuracy_meters != null ? ` (±${Math.round(loc.accuracy_meters)} m)` : ""}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      {plotted.length === 0 && (
        <div className="border-t border-line px-4 py-3 text-sm text-ink-500">
          No GPS locations reported yet. The map will place vehicles as drivers report their position.
        </div>
      )}
    </div>
  );
}
