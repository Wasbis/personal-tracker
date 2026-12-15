"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form";
import { undoQuickAction, type FormState } from "../actions";

const initial: FormState = {};

export function UndoForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(undoQuickAction, initial);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className="h-12 shrink-0 rounded-full border border-border px-4 text-sm font-semibold disabled:opacity-60">
        {pending ? "Membatalkan..." : "Batalkan"}
      </button>
    </form>
  );
}
