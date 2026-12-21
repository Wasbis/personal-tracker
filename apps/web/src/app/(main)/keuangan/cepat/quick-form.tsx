"use client";

import { Delete } from "lucide-react";
import { useActionState, useState } from "react";
import { ChoiceGroup, Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { formatRupiah } from "@/lib/money";
import { quickAddAction, type FormState } from "../actions";

export type QuickAccount = { id: string; name: string; ownerCode: "abid" | "x" | "pool" };
export type QuickCategory = { id: string; name: string };

const initial: FormState = {};
const MAX_DIGITS = 12;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"] as const;

const BEARERS = [
  { value: "personal_abid", label: "Abid" },
  { value: "shared", label: "Bersama" },
  { value: "personal_x", label: "X" },
];
const OWNER_LABEL = { abid: "Abid", x: "X", pool: "Dana Bersama" } as const;

export function QuickForm({
  accounts,
  frequent,
  others,
  defaultAccountId,
}: {
  accounts: QuickAccount[];
  frequent: QuickCategory[];
  others: QuickCategory[];
  defaultAccountId: string;
}) {
  const [state, formAction, pending] = useActionState(quickAddAction, initial);
  // One id per form, so a double tap or retry cannot save twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const [digits, setDigits] = useState("");
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [categoryId, setCategoryId] = useState("");
  const [borneBy, setBorneBy] = useState("personal_abid");
  const [asTemplate, setAsTemplate] = useState(false);

  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const amount = Number(digits || "0");

  const press = (key: (typeof KEYS)[number]) =>
    setDigits((d) => {
      if (key === "del") return d.slice(0, -1);
      const next = (d + key).replace(/^0+/, "");
      return next.length > MAX_DIGITS ? d : next;
    });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="amount" value={digits} />
      <input type="hidden" name="accountId" value={account.id} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="fundedBy" value={account.ownerCode} />

      <section aria-label="Nominal" className="rounded-lg bg-card-lilac p-5 text-center">
        <p className="text-sm text-ink-muted">Nominal</p>
        <p aria-live="polite" className="text-4xl font-bold tracking-tight">
          {formatRupiah(amount)}
        </p>
      </section>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Keypad nominal">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "del" ? "Hapus angka terakhir" : k}
            className="flex h-14 items-center justify-center rounded-lg border border-border bg-surface text-xl font-semibold active:bg-surface-2"
          >
            {k === "del" ? <Delete aria-hidden size={22} /> : k}
          </button>
        ))}
      </div>

      {frequent.length > 0 ? (
        <ChoiceGroup
          name="categoryPick"
          label="Kategori"
          options={frequent.map((c) => ({ value: c.id, label: c.name }))}
          value={categoryId}
          onChange={setCategoryId}
        />
      ) : null}
      <Field label={frequent.length > 0 ? "Kategori lain" : "Kategori"}>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
          <option value="">Tanpa kategori</option>
          {others.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <ChoiceGroup
        name="accountPick"
        label="Dibayar dari"
        options={accounts.map((a) => ({ value: a.id, label: a.name }))}
        value={account.id}
        onChange={setAccountId}
      />
      <p className="-mt-2 text-xs text-ink-muted">Dana: {OWNER_LABEL[account.ownerCode]} (mengikuti pemilik akun)</p>

      <ChoiceGroup name="borneBy" label="Ditanggung siapa?" options={BEARERS} value={borneBy} onChange={setBorneBy} />

      <label className="flex min-h-12 items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="saveTemplate"
          checked={asTemplate}
          onChange={(e) => setAsTemplate(e.target.checked)}
          className="size-6 accent-primary"
        />
        Simpan sebagai template
      </label>
      {asTemplate ? (
        <Field label="Nama template" hint="Contoh: Parkir kantor. Nominal, akun, dan kategori ikut tersimpan.">
          <input name="templateName" required maxLength={30} className={inputClass} />
        </Field>
      ) : null}

      {/* Sticks just above the floating bottom nav, so Simpan stays reachable on short phones. */}
      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 -mx-4 flex flex-col gap-2 bg-bg/95 px-4 pb-2 pt-2 backdrop-blur">
        <FormError message={state.error} />
        <SubmitButton pending={pending || amount === 0} pendingLabel={pending ? "Menyimpan..." : "Isi nominal dulu"}>
          Simpan
        </SubmitButton>
      </div>
    </form>
  );
}
