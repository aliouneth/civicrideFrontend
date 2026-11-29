"use client";

import { useEffect, useState } from "react";
import { apiFromBrowser, type SupportUser } from "@/lib/api";
import { Checkbox } from "@/components/ui/Checkbox";

/**
 * Compact list of active Support Team users to associate with a ride.
 * Options can be supplied by the caller; otherwise they are fetched once.
 */
export function SupportUsersPicker({
  value,
  onChange,
  options,
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  options?: SupportUser[];
}) {
  const [fetched, setFetched] = useState<SupportUser[]>([]);
  const [loading, setLoading] = useState(!options);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (options) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await apiFromBrowser<SupportUser[] | { data?: SupportUser[] }>(
          "/support-team-users",
        );
        if (cancelled) return;
        setFetched(Array.isArray(response) ? response : (response.data ?? []));
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load Support Team users.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [options]);

  const users = options ?? fetched;
  const selected = new Set(value);

  function toggle(id: number) {
    onChange(selected.has(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  return (
    <fieldset className="md:col-span-2">
      <legend className="mb-1 text-sm font-semibold">Support Team users</legend>
      {loading ? (
        <p className="text-sm text-ink-500" role="status">Loading Support Team users…</p>
      ) : error ? (
        <p className="text-sm font-medium text-bad-fg" role="alert">{error}</p>
      ) : users.length === 0 ? (
        <p className="text-sm text-ink-500">No active Support Team users are available.</p>
      ) : (
        <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-lg border border-line bg-paper p-3">
          {users.map((user) => (
            <Checkbox
              key={user.id}
              name={`support_user_${user.id}`}
              label={user.name}
              title={user.email}
              checked={selected.has(user.id)}
              onChange={() => toggle(user.id)}
            />
          ))}
        </div>
      )}
    </fieldset>
  );
}
