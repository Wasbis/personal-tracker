"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/money";
import { createTransferAction, type FormState } from "../actions";

export type AccountOption = { id: string; label: string; balance: number };

const initial: FormState = {};

export function TransferForm({
  accounts,
  today,
  defaultFromId,
}: {
  accounts: AccountOption[];
  today: string;
  defaultFromId?: string;
}) {
  const [state, formAction, pending] = useActionState(createTransferAction, initial);
  // One id per form, so a double tap or retry cannot create the transfer twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const fromDefault = accounts.some((a) => a.id === defaultFromId) ? defaultFromId : accounts[0]?.id;
  const toDefault = accounts.find((a) => a.id !== fromDefault)?.id;

  const options = accounts.map((a) => (
    <option key={a.id} value={a.id}>
      {a.label} ({formatRupiah(a.balance)})
    </option>
  ));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Dari akun">
        <select name="fromAccountId" defaultValue={fromDefault} className={inputClass}>
          {options}
        </select>
      </Field>
      <Field label="Ke akun">
        <select name="toAccountId" defaultValue={toDefault} className={inputClass}>
          {options}
        </select>
      </Field>
      <Field label="Nominal" hint="Pemisah ribuan otomatis. Contoh: 300.000">
        <MoneyInput name="amount" required />
      </Field>
      <Field label="Tanggal">
        <input name="date" type="date" required defaultValue={today} max={today} className={inputClass} />
      </Field>
      <Field label="Catatan (opsional)">
        <input name="note" maxLength={200} placeholder="Contoh: isi GoPay" className={inputClass} />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Memproses...">
        Transfer
      </SubmitButton>
    </form>
  );
}
