"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";

interface Props {
  rideId: number;
  passengerName: string;
  defaultMileage?: number | null;
  variant?: "primary" | "accent" | "ghost";
}

/**
 * Agency-only completion: closes out a trip the driver finished while unable
 * to use CivicRide. Skips the driver lifecycle steps; the server records the
 * acting staff member and marks the transition as an offline completion.
 */
export function CompleteRideButton({ rideId, passengerName, defaultMileage = null, variant = "ghost" }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mileage, setMileage] = useState(
    defaultMileage != null && defaultMileage > 0 ? String(defaultMileage) : "",
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function complete() {
    const claimed = Number(mileage);
    if (mileage.trim() === "" || Number.isNaN(claimed) || claimed < 0) {
      setError("Enter the mileage claimed before completing the ride.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/rides/${rideId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to_code: "completed",
          mileage_claimed: claimed,
          note: note.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body?.errors?.to_code?.[0] ??
            body?.errors?.mileage_claimed?.[0] ??
            body?.message ??
            "Could not complete the ride.",
        );
      }

      setOpen(false);
      setNote("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not complete the ride.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button
        variant={variant}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Complete ride
      </Button>

      {open && (
        <Modal
          title={`Mark ${passengerName}'s ride as completed?`}
          body="Use this when the driver completed the trip but could not access CivicRide. The completion is recorded under your name in the ride activity log."
          confirmLabel="Yes, mark completed"
          confirmVariant="accent"
          cancelLabel="Keep open"
          confirming={saving}
          onConfirm={complete}
          onClose={() => {
            if (!saving) setOpen(false);
          }}
        >
          <div className="mt-4 space-y-3">
            <Input
              label="Mileage claimed"
              name="mileage_claimed"
              type="number"
              step="any"
              min={0}
              required
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              hint={
                defaultMileage != null && defaultMileage > 0
                  ? `Estimated route distance: ${defaultMileage} mi — adjust if needed.`
                  : "The driver's reported mileage for this trip."
              }
            />
            <Textarea
              label="Note (optional)"
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Driver called dispatch — trip completed while the system was down."
            />
            {error && (
              <p role="alert" className="text-sm font-medium text-bad-fg">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
