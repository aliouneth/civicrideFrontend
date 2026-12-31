"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import type { ReactNode } from "react";

// Confirm step for destructive actions (e.g. Cancel ride). Focus moves into
// the dialog on open and returns on close; Escape cancels.
export function Modal({ title, body, children, confirmLabel, confirmVariant = "danger", onConfirm, onClose, confirming, cancelLabel = "Keep ride" }: {
  title: string; body?: string; children?: ReactNode; confirmLabel: string;
  confirmVariant?: "primary" | "accent" | "danger";
  onConfirm: () => void; onClose: () => void; confirming?: boolean; cancelLabel?: string;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, []);

  if (typeof document === "undefined") return null;

  // Portal to <body> so the dialog is never trapped by transformed/stacking
  // ancestors such as hover-lifting ride cards (position: fixed inside a
  // transformed element is relative to that element and can jitter).
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-4 sm:items-center" role="presentation" onClick={onClose}>
      <div
        role="alertdialog" aria-modal="true" aria-labelledby="modal-title"
        className="w-full max-w-md rounded-xl bg-card p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="modal-title" className="text-lg font-semibold">{title}</h2>
        {body && <p className="mt-2 text-sm text-ink-500">{body}</p>}
        {children}
        <div className="mt-6 flex gap-3">
          <Button variant="ghost" className="flex-1" onClick={onClose}>{cancelLabel}</Button>
          <span className="flex-1 [&>button]:w-full">
            <Button ref={confirmRef} variant={confirmVariant} loading={confirming} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
