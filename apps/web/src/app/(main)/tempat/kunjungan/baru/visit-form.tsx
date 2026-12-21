"use client";

import { useActionState, useState } from "react";
import { ChoiceGroup, Field, FormError, inputClass } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { VISIT_PURPOSE } from "@/lib/db/schema";
import { VISIT_PURPOSE_LABELS } from "@/lib/places/labels";
import { createVisitAction } from "../../actions";
import { PhotoField } from "./photo-field";

export type PlaceOption = { id: string; name: string };
export type AccountOption = { id: string; label: string; ownerCode: string };
export type CategoryOption = { id: string; name: string; parentId: string | null };

const PURPOSE_OPTIONS = VISIT_PURPOSE.map((p) => ({ value: p, label: VISIT_PURPOSE_LABELS[p] }));
const FUNDER_OPTIONS = [
  { value: "abid", label: "Abid" },
  { value: "x", label: "X" },
  { value: "pool", label: "Dana Bersama" },
];
const BEARER_OPTIONS = [
  { value: "shared", label: "Bersama" },
  { value: "personal_abid", label: "Abid" },
  { value: "personal_x", label: "X" },
];

export function VisitForm({
  places,
  selectedPlaceId,
  accounts,
  categories,
  defaultAccountId,
  defaultCategoryId,
  today,
  now,
}: {
  places: PlaceOption[];
  selectedPlaceId: string;
  accounts: AccountOption[];
  categories: CategoryOption[];
  defaultAccountId: string;
  defaultCategoryId: string;
  today: string;
  now: string;
}) {
  const [state, formAction, pending] = useActionState(createVisitAction, {});
  // One id per form view, so a double tap or retry cannot save the visit twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const [purpose, setPurpose] = useState("hangout");
  const [withX, setWithX] = useState(false);
  const [withTransaction, setWithTransaction] = useState(false);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [funder, setFunder] = useState<string | null>(null);
  const [bearer, setBearer] = useState<string | null>(null);

  // Funder follows the account owner and the bearer follows "bareng X" until the user chooses (D-031).
  const owner = accounts.find((a) => a.id === accountId)?.ownerCode ?? "abid";
  const funderValue = funder ?? owner;
  const bearerValue = bearer ?? (withX ? "shared" : "personal_abid");
  const parents = categories.filter((c) => !c.parentId);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={id} />
      <Field label="Tempat">
        <select name="placeId" required defaultValue={selectedPlaceId} className={inputClass}>
          {selectedPlaceId === "" ? <option value="" disabled>Pilih tempat</option> : null}
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal">
          <input name="date" type="date" required max={today} defaultValue={today} className={inputClass} />
        </Field>
        <Field label="Jam">
          <input name="time" type="time" required defaultValue={now} className={inputClass} />
        </Field>
      </div>

      <ChoiceGroup name="purpose" label="Tujuan" options={PURPOSE_OPTIONS} value={purpose} onChange={setPurpose} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm text-ink-muted">Bareng</legend>
        <label className="flex min-h-12 items-center gap-3 rounded-sm border border-border bg-surface px-4">
          <input type="checkbox" name="withX" checked={withX} onChange={(e) => setWithX(e.target.checked)} className="size-5" />
          X
        </label>
        <Field label="Teman lain" hint="Pisahkan dengan koma.">
          <input name="friends" maxLength={120} className={inputClass} autoComplete="off" />
        </Field>
      </fieldset>

      <PhotoField />

      <Field label="Menu yang dipesan">
        <input name="menuOrdered" maxLength={200} className={inputClass} placeholder="Es kopi susu, croissant" autoComplete="off" />
      </Field>
      <Field label="Catatan">
        <textarea name="note" maxLength={500} rows={3} className={`${inputClass} h-auto py-3`} />
      </Field>

      <fieldset className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
        <legend className="px-2 text-sm font-semibold">Biaya</legend>
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name="withTransaction" checked={withTransaction} onChange={(e) => setWithTransaction(e.target.checked)} className="size-5" />
          Catat sebagai pengeluaran
        </label>
        {withTransaction ? (
          <>
            <Field label="Nominal">
              <MoneyInput name="amount" required className={inputClass} placeholder="Rp 0 atau 87rb" />
            </Field>
            <Field label="Akun">
              <select name="accountId" required value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </Field>
            <ChoiceGroup name="fundedBy" label="Dibayar pakai dana siapa?" options={FUNDER_OPTIONS} value={funderValue} onChange={setFunder} />
            <ChoiceGroup name="borneBy" label="Ini buat siapa?" options={BEARER_OPTIONS} value={bearerValue} onChange={setBearer} />
            <Field label="Kategori">
              <select name="categoryId" defaultValue={defaultCategoryId} className={inputClass}>
                <option value="">Tanpa kategori</option>
                {parents.map((p) => {
                  const children = categories.filter((c) => c.parentId === p.id);
                  return children.length === 0 ? (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ) : (
                    <optgroup key={p.id} label={p.name}>
                      <option value={p.id}>{p.name} (umum)</option>
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </Field>
            <p className="text-xs text-ink-muted">Dana dan penanggung beda akan membuat piutang otomatis, sama seperti transaksi biasa.</p>
          </>
        ) : null}
      </fieldset>

      <FormError message={state.error} />
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={pending} className="h-12 rounded-full border border-border bg-surface-2 font-semibold disabled:opacity-60">
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
        <button type="submit" name="after" value="review" disabled={pending} className="h-12 rounded-full bg-primary font-semibold text-primary-ink disabled:opacity-60">
          Simpan + review
        </button>
      </div>
    </form>
  );
}
