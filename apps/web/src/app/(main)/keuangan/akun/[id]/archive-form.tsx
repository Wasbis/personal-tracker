"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form";
import { setAccountArchivedAction, type FormState } from "../../actions";

const initial: FormState = {};

export function ArchiveForm({ id, archived }: { id: string; archived: boolean }) {
  const [state, formAction, pending] = useActionState(setAccountArchivedAction, initial);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archived" value={String(!archived)} />
      <FormError message={state.error} />
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-full border border-border bg-surface-2 font-medium disabled:opacity-60"
      >
        {archived ? "Aktifkan lagi" : "Arsipkan akun"}
      </button>
    </form>
  );
}
