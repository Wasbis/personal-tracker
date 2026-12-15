"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form";
import { deleteTransactionAction, type FormState } from "../../actions";

const initial: FormState = {};

export function DeleteForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(deleteTransactionAction, initial);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Hapus transaksi ini? Saldo akan dikembalikan dan piutangnya dibatalkan.")) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="id" value={id} />
      <FormError message={state.error} />
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-full border border-error/60 px-6 font-semibold text-error disabled:opacity-60"
      >
        {pending ? "Menghapus..." : "Hapus transaksi"}
      </button>
    </form>
  );
}
