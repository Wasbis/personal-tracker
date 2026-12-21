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

/** Single-choice pills (radio inputs), 48px tap targets. The selected pill is marked by fill and a check, not color alone. */
export function ChoiceGroup({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm text-ink-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-12 min-w-12 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-base has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-semibold has-[:checked]:text-primary-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {value === o.value ? <span aria-hidden>✓</span> : null}
            <span className="truncate">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
