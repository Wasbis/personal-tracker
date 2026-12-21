"use client";

import { useActionState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { INSTITUTION_KIND_LABELS } from "@/lib/ledger/labels";
import { submitInstitutionRequestAction } from "../../../actions";
import type { FormState } from "../../../actions";

const initial: FormState = {};

export function RequestForm() {
  const [state, formAction, pending] = useActionState(submitInstitutionRequestAction, initial);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Nama bank atau dompet">
        <input name="name" required minLength={2} maxLength={60} placeholder="Contoh: Bank Contoh" className={inputClass} />
      </Field>
      <Field label="Jenis (opsional)">
        <select name="kind" defaultValue="" className={inputClass}>
          <option value="">Tidak tahu</option>
          {Object.entries(INSTITUTION_KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Catatan (opsional)" hint="Misal nama aplikasinya">
        <input name="note" maxLength={300} className={inputClass} />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Mengirim...">
        Kirim permintaan
      </SubmitButton>
    </form>
  );
}
