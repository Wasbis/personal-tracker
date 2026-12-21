"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { institutionKindsFor, USER_ACCOUNT_TYPES } from "@/lib/ledger/constants";
import type { InstitutionOption } from "@/lib/institutions";
import { ACCOUNT_TYPE_LABELS } from "@/lib/ledger/labels";
import { InstitutionPicker } from "./institution-picker";
import { createAccountAction, type FormState } from "../../actions";

const initial: FormState = {};

export function AccountForm({ institutions }: { institutions: InstitutionOption[] }) {
  const [state, formAction, pending] = useActionState(createAccountAction, initial);
  // One id per form, so a double tap or retry cannot create the account twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<string>("bank");
  const isCredit = type === "credit";
  const [institutionId, setInstitutionId] = useState("");
  const kinds = institutionKindsFor(type);
  const options = institutions.filter((i) => kinds.includes(i.kind));
  const chosen = options.find((i) => i.id === institutionId);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Nama akun">
        <input name="name" required maxLength={60} placeholder="Contoh: BCA Abid" className={inputClass} />
      </Field>
      <Field label="Jenis">
        <select
          name="type"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setInstitutionId("");
          }}
          className={inputClass}
        >
          {USER_ACCOUNT_TYPES.map((t) => (
            <option key={t} value={t}>
              {ACCOUNT_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </Field>
      {kinds.length > 0 ? (
        <Field label="Bank atau dompet (opsional)" hint="Dipakai untuk menampilkan logo dan mengelompokkan akun">
          <InstitutionPicker name="institutionId" options={options} value={chosen ? institutionId : ""} onChange={setInstitutionId} />
        </Field>
      ) : null}
      <Field label="Pemilik">
        <select name="ownerPartyCode" defaultValue="abid" className={inputClass}>
          <option value="abid">Abid</option>
          <option value="x">X</option>
        </select>
      </Field>
      <Field
        label={isCredit ? "Utang saat ini" : "Saldo awal"}
        hint={isCredit ? "Isi jumlah yang harus dibayar, kosongkan bila belum ada. Contoh: 1.500.000" : "Boleh dikosongkan. Contoh: 250.000"}
      >
        <MoneyInput name="openingBalance" />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Simpan akun
      </SubmitButton>
    </form>
  );
}
