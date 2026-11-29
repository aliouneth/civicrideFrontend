"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiErrorResponse, apiFromBrowser } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function ChangePasswordForm({ homeHref }: { homeHref: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(form: FormData): Promise<void> {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    try {
      await apiFromBrowser("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      router.push(homeHref);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiErrorResponse) {
        if (error.body.errors) {
          setFieldErrors(error.body.errors);
          document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
        } else {
          setFormError(error.body.message ?? "Could not change your password.");
        }
      } else {
        setFormError("Network error — check your connection and retry.");
      }
    } finally {
      setSaving(false);
    }
  }

  const err = (name: string) => fieldErrors[name]?.[0];

  return (
    <form action={submit} className="space-y-4" noValidate>
      <Input
        name="current_password"
        type="password"
        label="Current password"
        error={err("current_password")}
        autoComplete="current-password"
        required
      />
      <Input
        name="password"
        type="password"
        label="New password"
        hint="Minimum 10 characters, with letters and numbers."
        error={err("password")}
        autoComplete="new-password"
        required
      />
      <Input
        name="password_confirmation"
        type="password"
        label="Confirm new password"
        error={err("password_confirmation")}
        autoComplete="new-password"
        required
      />
      {formError && <p role="alert" className="text-sm font-medium text-bad-fg">{formError}</p>}
      <Button type="submit" loading={saving} className="w-full">
        Change password
      </Button>
    </form>
  );
}
