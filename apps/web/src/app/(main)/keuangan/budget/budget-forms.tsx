"use client";

import { useActionState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { clearBudgetAction, copyBudgetAction, setBudgetAction, setSharedShareAction } from "./actions";

export function AmountForm({ month, categoryId, current, label }: { month: string; categoryId: string | null; current: number | null; label: string }) {
  const [state, formAction, pending] = useActionState(setBudgetAction, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      {categoryId ? <input type="hidden" name="categoryId" value={categoryId} /> : null}
      <Field label={label}>
        <MoneyInput name="amount" required defaultValue={current === null ? "" : String(current)} className={inputClass} placeholder="Rp 0 atau 2jt" />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        {state.ok ? "Tersimpan ✓" : "Simpan budget"}
      </SubmitButton>
    </form>
  );
}

export function ClearForm({ month, categoryId }: { month: string; categoryId: string | null }) {
  const [state, formAction, pending] = useActionState(clearBudgetAction, {});
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Hapus budget ini? Pengeluaran tetap tercatat.")) e.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="month" value={month} />
      {categoryId ? <input type="hidden" name="categoryId" value={categoryId} /> : null}
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className="min-h-12 self-start px-2 text-sm text-error underline disabled:opacity-60">
        {pending ? "Menghapus..." : "Hapus budget"}
      </button>
    </form>
  );
}

export function CopyForm({ month }: { month: string }) {
  const [state, formAction, pending] = useActionState(copyBudgetAction, {});
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="month" value={month} />
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className="h-12 rounded-full border border-border bg-surface-2 font-semibold disabled:opacity-60">
        {pending ? "Menyalin..." : "Salin budget dari bulan sebelumnya"}
      </button>
    </form>
  );
}

export function AddCategoryBudgetForm({ month, options }: { month: string; options: Array<{ id: string; name: string }> }) {
  const [state, formAction, pending] = useActionState(setBudgetAction, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      <Field label="Kategori">
        <select name="categoryId" required defaultValue="" className={inputClass}>
          <option value="" disabled>
            Pilih kategori
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Budget">
        <MoneyInput name="amount" required className={inputClass} placeholder="Rp 0 atau 500rb" />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        {state.ok ? "Tersimpan ✓" : "Tambah budget kategori"}
      </SubmitButton>
    </form>
  );
}

export function SharedShareForm({ percent }: { percent: number }) {
  const [state, formAction, pending] = useActionState(setSharedShareAction, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field label="Porsi Abid dari pengeluaran Bersama (%)" hint="Dipakai untuk menghitung budget. Pengeluaran 'Pribadi X' tidak dihitung.">
        <input name="percent" required inputMode="numeric" defaultValue={percent} className={inputClass} />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        {state.ok ? "Tersimpan ✓" : "Simpan persentase"}
      </SubmitButton>
    </form>
  );
}
