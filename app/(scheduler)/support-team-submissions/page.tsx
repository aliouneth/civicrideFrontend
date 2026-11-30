"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFromBrowser, type Ride, type User } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/rides/StatusBadge";

const REVIEW_ROLES = ["supervisor", "admin", "scheduler"];

interface CancellationReason {
  id: number;
  code: string;
  label: string;
  is_active: boolean;
}

export default function SupportTeamSubmissionsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [rides, setRides] = useState<Ride[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<Ride | null>(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [reasons, setReasons] = useState<CancellationReason[]>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await apiFromBrowser<Ride[] | { data?: Ride[] }>("/rides/support-submissions");
      setRides(Array.isArray(response) ? response : (response.data ?? []));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load submissions.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await apiFromBrowser<User>("/auth/me");
        if (cancelled) return;
        if (!REVIEW_ROLES.includes(user.role?.name ?? "")) {
          router.replace("/dashboard");
          return;
        }
        setAllowed(true);
        await load();
        try {
          const response = await apiFromBrowser<CancellationReason[] | { data?: CancellationReason[] }>(
            "/cancellation-reasons",
          );
          const list = Array.isArray(response) ? response : (response.data ?? []);
          if (!cancelled) setReasons(list.filter((r) => r.is_active));
        } catch {
          // Cancellation still works with a free-text reason.
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load submissions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [load, router]);

  async function transition(ride: Ride, toCode: string, cancellationReason?: string) {
    setBusyId(ride.id);
    setActionError(null);
    try {
      await apiFromBrowser(`/rides/${ride.id}/transition`, {
        method: "POST",
        body: JSON.stringify({
          to_code: toCode,
          ...(cancellationReason ? { reason: cancellationReason } : {}),
        }),
      });
      setRejecting(null);
      setReason("");
      setDetails("");
      await load();
      router.refresh();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not review this submission.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-sm text-ink-500">Loading submissions…</p>;
  if (!allowed) return null;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold">Support Team Submissions</h1>
      <p className="mt-1 text-sm text-ink-500">
        Review rides submitted by Support Team before they reach the dispatch board.
      </p>

      {error && <p role="alert" className="mt-4 text-sm font-medium text-bad-fg">{error}</p>}
      {actionError && <p role="alert" className="mt-4 text-sm font-medium text-bad-fg">{actionError}</p>}

      {rides.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No submissions to review"
            body="New Support Team submissions will appear here until you accept or reject them."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rides.map((ride) => (
            <Card key={ride.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{ride.passenger_info?.name ?? `Ride #${ride.id}`}</p>
                  <p className="tnum text-sm text-ink-500">Ride #{ride.id}</p>
                </div>
                <StatusBadge code={ride.status.code} />
              </div>

              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex gap-2">
                  <dt className="w-16 shrink-0 font-semibold text-ink-500">Pickup</dt>
                  <dd>{ride.pickup_address}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-16 shrink-0 font-semibold text-ink-500">When</dt>
                  <dd className="tnum">{formatDateTime(ride.scheduled_pickup_at)}</dd>
                </div>
                {ride.support_users && ride.support_users.length > 0 && (
                  <div className="flex gap-2">
                    <dt className="w-16 shrink-0 font-semibold text-ink-500">Support</dt>
                    <dd>{ride.support_users.map((user) => user.name).join(", ")}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <Link href={`/rides/${ride.id}/edit`}>
                  <Button variant="ghost" disabled={busyId === ride.id}>Edit</Button>
                </Link>
                <Button
                  variant="accent"
                  loading={busyId === ride.id}
                  onClick={() => void transition(ride, "pending")}
                >
                  Accept
                </Button>
                <Button
                  variant="dangerOutline"
                  disabled={busyId === ride.id}
                  onClick={() => { setRejecting(ride); setReason(""); setDetails(""); }}
                >
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {rejecting && (
        <Modal
          title={`Reject ride #${rejecting.id}?`}
          body="The ride will be cancelled and leave the review queue."
          confirmLabel="Reject submission"
          cancelLabel="Keep submission"
          confirming={busyId === rejecting.id}
          onClose={() => setRejecting(null)}
          onConfirm={() => void transition(
            rejecting,
            "cancelled",
            reason || details.trim() || "other",
          )}
        >
          <div className="mt-4 space-y-3">
            {actionError && <p role="alert" className="text-sm font-medium text-bad-fg">{actionError}</p>}
            {reasons.length > 0 && (
              <Select
                name="cancellation_reason"
                label="Cancellation reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                options={[
                  { value: "", label: "Choose a reason…" },
                  ...reasons.map((r) => ({ value: r.code, label: r.label })),
                ]}
              />
            )}
            <Textarea
              name="reject_details"
              label="Details (optional)"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
