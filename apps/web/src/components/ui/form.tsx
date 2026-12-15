// Shared form controls. Same look as the login form: 48px tall, token colors only (docs/04).
import type { ReactNode } from "react";

export const inputClass = "h-12 rounded-sm border border-border bg-surface px-4 text-base text-ink";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
      {label}
      {children}
      {hint ? <span className="text-xs">{hint}</span> : null}
    </label>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-sm border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
      {message}
    </p>
  );
}

export function SubmitButton({ pending, children, pendingLabel }: { pending: boolean; children: ReactNode; pendingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-12 rounded-full bg-primary px-6 font-semibold text-primary-ink disabled:opacity-60"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
