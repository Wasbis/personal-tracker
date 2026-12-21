"use client";

import { useActionState } from "react";
import { FormError } from "./form";

type State = { error?: string; ok?: boolean };

/** A destructive button that asks first. The action receives the form with a hidden `id`. */
export function DeleteButton({
  action,
  id,
  label,
  pendingLabel = "Menghapus...",
  confirmText,
  className = "h-12 rounded-full border border-error/60 px-6 font-semibold text-error disabled:opacity-60",
}: {
  action: (prev: State, fd: FormData) => Promise<State>;
  id: string;
  label: string;
  pendingLabel?: string;
  confirmText: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(confirmText)) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="id" value={id} />
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className={className}>
        {pending ? pendingLabel : label}
      </button>
    </form>
  );
}
