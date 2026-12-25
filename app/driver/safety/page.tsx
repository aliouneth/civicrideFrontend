"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { ApiErrorResponse, apiFromBrowser, type User } from "@/lib/api";
import {
  SAFETY_CATEGORIES,
  ALL_SAFETY_QUESTIONS,
  captureCoordinates,
  compressImageFile,
  type SafetyDefect,
  type SafetyStatus,
} from "@/lib/safety";

type Mode = "loading" | "resolve" | "checklist" | "lockout";

interface Draft {
  note: string;
  file: File | null;
  preview: string | null;
}

function formatTimestamp(value: string | null): string {
  if (!value) return "Previous login";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function DriverSafetyPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [status, setStatus] = useState<SafetyStatus | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ALL_SAFETY_QUESTIONS.map((q) => [q.id, true])),
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [acknowledged, setAcknowledged] = useState(false);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockout, setLockout] = useState({ title: "Cannot login at this time.", sub: "" });
  const previewUrls = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [safetyResult, meResult] = await Promise.allSettled([
          apiFromBrowser<SafetyStatus>("/driver/safety-status"),
          apiFromBrowser<User>("/auth/me"),
        ]);
        if (!active) return;
        if (safetyResult.status === "rejected") {
          setError("Could not load your safety status. Please retry or log out.");
          setMode("resolve");
          return;
        }
        if (meResult.status === "fulfilled") {
          setVehicleId(meResult.value.driver_profile?.default_vehicle?.id ?? null);
        }
        const next = safetyResult.value;
        setStatus(next);
        if (!next.blocked) {
          router.replace("/driver");
          router.refresh();
          return;
        }
        setMode(next.requiresResolution ? "resolve" : "checklist");
      } catch {
        if (active) setError("Could not load your safety status. Please retry or log out.");
      }
    })();
    return () => {
      active = false;
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [router]);

  function setDraft(id: string, patch: Partial<Draft>) {
    setDrafts((current) => {
      const prev = current[id] ?? { note: "", file: null, preview: null };
      if (patch.file && prev.preview) URL.revokeObjectURL(prev.preview);
      return {
        ...current,
        [id]: {
          ...prev,
          ...patch,
          preview: patch.file ? URL.createObjectURL(patch.file) : (patch.preview ?? prev.preview),
        },
      };
    });
  }

  function pickImage(id: string, file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    previewUrls.current.push(url);
    setDraft(id, { file, preview: url });
  }

  async function submitResolutions() {
    if (!status) return;
    const defects = status.openDefects;
    const missing = defects.filter((d) => !drafts[d.id]?.file || !drafts[d.id]?.note.trim());
    if (missing.length > 0) {
      setError("Attach a photo and a brief resolution note for every listed issue.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.append(
        "resolutions",
        JSON.stringify(
          defects.map((d: SafetyDefect) => ({
            defect_id: d.id,
            resolution_note: (drafts[d.id]?.note ?? "").trim(),
          })),
        ),
      );
      for (const defect of defects) {
        const file = drafts[defect.id]?.file;
        if (!file) continue;
        form.append(`photos[${defect.id}]`, await compressImageFile(file));
      }
      const res = await fetch("/api/driver/resolve-defects", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message ?? "Could not save resolution proof. Please try again.");
      }
      const next = body.safety_status as SafetyStatus;
      setStatus(next);
      setDrafts({});
      if (next.requiresResolution) {
        setMode("resolve");
        setError("Some issues still need proof of resolution.");
      } else if (next.blocked) {
        setStep(0);
        setMode("checklist");
      } else {
        router.replace("/driver");
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save resolution proof.");
    } finally {
      setSaving(false);
    }
  }

  async function submitInspection() {
    setSaving(true);
    setError(null);
    const coordinates = await captureCoordinates();
    try {
      const body = await apiFromBrowser<{ status: "PASSED" | "FAILED"; lockout?: boolean; message?: string; sub_message?: string; safety_status?: SafetyStatus }>(
        "/driver/safety-inspection",
        {
          method: "POST",
          body: JSON.stringify({
            responses: ALL_SAFETY_QUESTIONS.map((q) => ({
              question_id: q.id,
              answer: answers[q.id] !== false,
              note: answers[q.id] === false ? (notes[q.id]?.trim() || null) : null,
            })),
            ...(vehicleId ? { vehicle_id: vehicleId } : {}),
            ...(coordinates ?? {}),
          }),
        },
      );
      if (body.lockout || body.status === "FAILED") {
        setLockout({
          title: body.message ?? "Cannot login at this time.",
          sub: body.sub_message ?? "",
        });
        setMode("lockout");
        return;
      }
      router.replace("/driver");
      router.refresh();
    } catch (e) {
      if (e instanceof ApiErrorResponse && e.status === 423) {
        setLockout({
          title: e.body.message || "Cannot login at this time.",
          sub: (e.body as { sub_message?: string }).sub_message ?? "",
        });
        setMode("lockout");
        return;
      }
      setError(e instanceof Error ? e.message : "Could not save your safety check. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  async function exitToLogin() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  const category = SAFETY_CATEGORIES[step];
  const isLastStep = step === SAFETY_CATEGORIES.length - 1;
  const failedCount = ALL_SAFETY_QUESTIONS.filter((q) => answers[q.id] === false).length;

  return (
    <div className="min-h-dvh bg-paper">
      <div className="mx-auto min-h-dvh max-w-lg bg-card pb-12">
        <header className="bg-brand-gradient px-4 pt-5 pb-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-white/70">CivicRide</p>
              <h1 className="text-xl font-bold">Daily Driver Safety Check</h1>
            </div>
            <LogoutButton variant="onBrand" className="min-h-[44px] rounded-lg px-3 text-sm" />
          </div>
        </header>

        <main className="p-4 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-bad-fg/30 bg-bad-bg px-4 py-3 text-sm text-bad-fg">
              {error}
            </div>
          )}

          {mode === "loading" && (
            <div className="py-12 text-center text-ink-500" role="status">Checking your safety status…</div>
          )}

          {mode === "lockout" && (
            <section aria-labelledby="lockout-title" className="space-y-5 py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-bad-bg text-3xl text-bad-fg" aria-hidden>!</div>
              <h2 id="lockout-title" className="text-2xl font-bold text-bad-fg">{lockout.title}</h2>
              <p className="text-ink-700">
                {lockout.sub || "One or more safety requirements were not met. Fleet dispatch has been notified, and photo proof of resolution will be required at your next login."}
              </p>
              <Button variant="danger" className="w-full" onClick={() => void exitToLogin()}>
                Log Out / Exit
              </Button>
            </section>
          )}

          {mode === "resolve" && status && (
            <section aria-labelledby="resolve-title" className="space-y-4">
              <div>
                <h2 id="resolve-title" className="text-xl font-bold text-ink-900">Resolve Previous Safety Issues</h2>
                <p className="mt-1 text-sm text-ink-600">
                  Your previous safety check did not pass. Upload a live photo showing each issue has been fixed and add a brief resolution note before continuing to today&apos;s checklist.
                </p>
              </div>
              {status.openDefects.length === 0 ? (
                <p className="rounded-lg border border-line bg-paper p-4 text-sm text-ink-600">
                  No unresolved issues are listed. Refresh to continue.
                </p>
              ) : (
                status.openDefects.map((defect) => {
                  const draft = drafts[defect.id];
                  return (
                    <div key={defect.id} className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                          Reported {formatTimestamp(defect.created_at)}
                        </p>
                        <p className="mt-1 font-semibold text-ink-900">{defect.question_text}</p>
                        {defect.failure_note && (
                          <p className="mt-1 text-sm text-ink-700">Original note: {defect.failure_note}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
                          Take Photo
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="sr-only"
                            onChange={(e) => pickImage(defect.id, e.target.files?.[0])}
                          />
                        </label>
                        <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-line bg-card px-4 text-sm font-semibold text-ink-900 hover:bg-paper">
                          Choose Image
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => pickImage(defect.id, e.target.files?.[0])}
                          />
                        </label>
                      </div>
                      {draft?.preview && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={draft.preview} alt="Resolution proof preview" className="h-32 w-auto rounded-lg border border-line object-cover" />
                      )}
                      <label className="block text-sm font-medium text-ink-900" htmlFor={`resolution-note-${defect.id}`}>
                        Resolution note
                      </label>
                      <textarea
                        id={`resolution-note-${defect.id}`}
                        rows={2}
                        maxLength={500}
                        value={draft?.note ?? ""}
                        onChange={(e) => setDraft(defect.id, { note: e.target.value })}
                        placeholder="e.g. Replaced headlight bulb, inflated front left tire to 35 PSI"
                        className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink-900"
                      />
                    </div>
                  );
                })
              )}
              <Button className="w-full" loading={saving} disabled={status.openDefects.length === 0} onClick={() => void submitResolutions()}>
                Submit Resolution Proof
              </Button>
            </section>
          )}

          {mode === "checklist" && category && (
            <section aria-labelledby="checklist-title" className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-brand-700">
                <span>Step {step + 1} of {SAFETY_CATEGORIES.length}</span>
                <span className="text-ink-500">{failedCount === 0 ? "All clear" : `${failedCount} issue${failedCount === 1 ? "" : "s"} reported`}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={SAFETY_CATEGORIES.length}>
                <div className="h-full bg-brand-600" style={{ width: `${((step + 1) / SAFETY_CATEGORIES.length) * 100}%` }} />
              </div>
              <h2 id="checklist-title" className="text-xl font-bold text-ink-900">{category.title}</h2>
              <p className="text-sm text-ink-600">
                All items default to Yes. Switch any item to No and describe the issue if it is not safe.
              </p>

              <div className="space-y-3">
                {category.questions.map((question, idx) => {
                  const answer = answers[question.id] !== false;
                  return (
                    <div key={question.id} className={`rounded-xl border p-4 ${answer ? "border-line bg-card" : "border-bad-fg/40 bg-bad-bg/40"}`}>
                      <p className="text-sm font-semibold text-ink-900">
                        {idx + 1}. {question.question_text}
                      </p>
                      <div className="mt-3 flex gap-2" role="group" aria-label={question.question_text}>
                        <button
                          type="button"
                          aria-pressed={answer}
                          onClick={() => setAnswers((a) => ({ ...a, [question.id]: true }))}
                          className={`min-h-[44px] flex-1 rounded-lg border text-sm font-semibold transition-colors ${answer ? "border-emerald-600 bg-emerald-600 text-white" : "border-line bg-card text-ink-900 hover:bg-paper"}`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          aria-pressed={!answer}
                          onClick={() => setAnswers((a) => ({ ...a, [question.id]: false }))}
                          className={`min-h-[44px] flex-1 rounded-lg border text-sm font-semibold transition-colors ${!answer ? "border-bad-fg bg-bad-fg text-white" : "border-line bg-card text-ink-900 hover:bg-paper"}`}
                        >
                          No
                        </button>
                      </div>
                      {!answer && (
                        <label className="mt-3 block text-sm text-ink-700">
                          Describe the issue
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={notes[question.id] ?? ""}
                            onChange={(e) => setNotes((n) => ({ ...n, [question.id]: e.target.value }))}
                            placeholder="What needs attention?"
                            className="mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink-900"
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>

              {isLastStep && (
                <div className="rounded-xl border border-line bg-paper p-4">
                  <Checkbox
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    label="I acknowledge that I have completed this pre-trip safety inspection and that all answers are accurate."
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button variant="ghost" className="flex-1" disabled={step === 0 || saving} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                  Back
                </Button>
                {isLastStep ? (
                  <Button
                    variant="accent"
                    className="flex-1"
                    loading={saving}
                    disabled={!acknowledged}
                    onClick={() => void submitInspection()}
                  >
                    Complete &amp; Start Shift
                  </Button>
                ) : (
                  <Button className="flex-1" onClick={() => setStep((s) => Math.min(SAFETY_CATEGORIES.length - 1, s + 1))}>
                    Next
                  </Button>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
