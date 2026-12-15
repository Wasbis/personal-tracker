"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { USER_ACCOUNT_TYPES } from "@/lib/ledger/constants";
import { ACCOUNT_TYPE_LABELS } from "@/lib/ledger/labels";
import { createAccountAction, type FormState } from "../../actions";

const initial: FormState = {};

export function AccountForm() {
  const [state, formAction, pending] = useActionState(createAccountAction, initial);
  // One id per form, so a double tap or retry cannot create the account twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<string>("bank");
  const isCredit = type === "credit";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Nama akun">
        <input name="name" required maxLength={60} placeholder="Contoh: BCA Abid" className={inputClass} />
      </Field>
      <Field label="Jenis">
        <select name="type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
          {USER_ACCOUNT_TYPES.map((t) => (
            <option key={t} value={t}>
              {ACCOUNT_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Pemilik">
        <select name="ownerPartyCode" defaultValue="abid" className={inputClass}>
          <option value="abid">Abid</option>
          <option value="x">X</option>
        </select>
      </Field>
      <Field
        label={isCredit ? "Utang saat ini" : "Saldo awal"}
        hint={isCredit ? "Isi jumlah yang harus dibayar, kosongkan bila belum ada. Contoh: 1,5jt" : "Boleh dikosongkan. Contoh: 250000, 250.000, atau 250rb"}
      >
        <input name="openingBalance" inputMode="decimal" placeholder="0" className={inputClass} />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Simpan akun
      </SubmitButton>
    </form>
  );
}
