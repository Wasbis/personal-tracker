"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { createParameterAction, recalculateReviewsAction, updateParameterAction } from "./actions";

type Parameter = { id: string; name: string; weight: number; active: boolean };

export function ParameterRow({ p }: { p: Parameter }) {
  const [state, formAction, pending] = useActionState(updateParameterAction, {});
  return (
    <li className="p-4">
      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={p.id} />
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Field label="Nama">
            <input name="name" required maxLength={40} defaultValue={p.name} className={inputClass} autoComplete="off" />
          </Field>
          <Field label="Bobot">
            <input name="weight" required inputMode="decimal" defaultValue={String(p.weight).replace(".", ",")} className={inputClass} />
          </Field>
        </div>
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name="active" defaultChecked={p.active} className="size-5" />
          Dipakai di form review
        </label>
        <FormError message={state.error} />
        <SubmitButton pending={pending} pendingLabel="Menyimpan...">
          {state.ok ? "Tersimpan ✓" : "Simpan"}
        </SubmitButton>
      </form>
    </li>
  );
}

export function NewParameterForm() {
  const [state, formAction, pending] = useActionState(createParameterAction, {});
  const [version, setVersion] = useState(0);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setVersion((v) => v + 1);
  }
  return (
    <form key={version} action={formAction} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="font-semibold">Tambah parameter</h2>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <Field label="Nama">
          <input name="name" required maxLength={40} className={inputClass} autoComplete="off" />
        </Field>
        <Field label="Bobot">
          <input name="weight" required inputMode="decimal" defaultValue="1" className={inputClass} />
        </Field>
      </div>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Tambah
      </SubmitButton>
    </form>
  );
}

export function RecalculateForm() {
  const [state, formAction, pending] = useActionState(recalculateReviewsAction, {});
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Hitung ulang semua review lama dengan bobot sekarang? Skor lama akan berubah.")) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className="h-12 rounded-full border border-border bg-surface-2 font-semibold disabled:opacity-60">
        {pending ? "Menghitung..." : state.ok ? "Selesai dihitung ulang ✓" : "Hitung ulang review lama"}
      </button>
    </form>
  );
}
