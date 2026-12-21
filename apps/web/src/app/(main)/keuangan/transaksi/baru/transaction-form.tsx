"use client";

import { useActionState, useState } from "react";
import { ChoiceGroup, Field, FormError, SubmitButton, buttonSecondaryClass, inputClass } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { Segmented } from "@/components/ui/segmented";
import { FlagHint, ScanPanel, flagRing, type ScanContext } from "../../../scan/[id]/scan-panel";
import { formatRupiah, parseRupiah } from "@/lib/money";
import { createTransactionAction, updateTransactionAction, type FormState } from "../../actions";

export type AccountOption = { id: string; label: string; balance: number };
export type CategoryOption = { id: string; name: string; parentId: string | null };

type Line = { key: string; name: string; amount: string; borneBy: string };

const initialState: FormState = {};

/** Values to prefill when editing an existing transaction (R6). The type cannot change. */
export type TransactionFormInitial = {
  transactionId: string;
  type: "expense" | "income";
  accountId: string | null;
  categoryId: string | null;
  merchantName: string;
  note: string;
  date: string;
  fundedBy: string;
  borneBy: string;
  amount: string;
  lines: Array<{ name: string; amount: string; borneBy: string }>;
  tax: string;
  discount: string;
};
const newLine = (): Line => ({ key: crypto.randomUUID(), name: "", amount: "", borneBy: "shared" });

const TYPE_OPTIONS = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
];
const FUNDER_OPTIONS = [
  { value: "abid", label: "Abid" },
  { value: "x", label: "X" },
  { value: "pool", label: "Dana Bersama" },
];
const BEARER_OPTIONS = [
  { value: "shared", label: "Bersama" },
  { value: "personal_abid", label: "Abid" },
  { value: "personal_x", label: "X" },
  { value: "split", label: "Per item" },
];
const ITEM_BEARER_OPTIONS = BEARER_OPTIONS.filter((o) => o.value !== "split");

function CategorySelect({ categories, defaultValue }: { categories: CategoryOption[]; defaultValue: string }) {
  const parents = categories.filter((c) => !c.parentId);
  return (
    <select name="categoryId" defaultValue={defaultValue} className={inputClass}>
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
  );
}

export function TransactionForm({
  accounts,
  expenseCategories,
  incomeCategories,
  today,
  edit,
  scan,
  scanPrefill,
}: {
  accounts: AccountOption[];
  expenseCategories: CategoryOption[];
  incomeCategories: CategoryOption[];
  today: string;
  edit?: TransactionFormInitial;
  /** Set on the scan confirmation screen: the form starts from what was read and nothing is saved until the user presses Simpan. */
  scan?: ScanContext;
  scanPrefill?: Omit<TransactionFormInitial, "transactionId">;
}) {
  const [state, formAction, pending] = useActionState(edit ? updateTransactionAction : createTransactionAction, initialState);
  const init: Omit<TransactionFormInitial, "transactionId"> | undefined = edit ?? scanPrefill;
  const [force, setForce] = useState(false);
  // One id per form, so a double tap or retry cannot create the transaction twice (D-024).
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<string>(init?.type ?? "expense");
  const [fundedBy, setFundedBy] = useState(init?.fundedBy ?? "abid");
  const [borneBy, setBorneBy] = useState(init?.borneBy ?? "shared");
  const [lines, setLines] = useState<Line[]>(() =>
    init && init.lines.length > 0 ? init.lines.map((l) => ({ ...l, key: crypto.randomUUID() })) : [newLine()],
  );
  const [tax, setTax] = useState(init?.tax ?? "");
  const [discount, setDiscount] = useState(init?.discount ?? "");

  const isExpense = type === "expense";
  const isSplit = isExpense && borneBy === "split";

  const updateLine = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const parsedTotal =
    lines.reduce((sum, l) => sum + (parseRupiah(l.amount) ?? 0), 0) + (parseRupiah(tax) ?? 0) - (parseRupiah(discount) ?? 0);

  const accountOptions = accounts.map((a) => (
    <option key={a.id} value={a.id}>
      {a.label} ({formatRupiah(a.balance)})
    </option>
  ));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      {scan ? (
        <>
          <input type="hidden" name="scanJobId" value={scan.jobId} />
          <input type="hidden" name="forceSave" value={force ? "1" : "0"} />
          <ScanPanel scan={scan} force={force} onForce={setForce} />
          {scan.itemCount > 0 && borneBy !== "split" ? (
            <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink-muted">
              Struk ini punya {scan.itemCount} item. Pilih &quot;Per item&quot; di bawah bila tiap item ditanggung orang berbeda.
            </p>
          ) : null}
        </>
      ) : null}
      {edit ? (
        <>
          <input type="hidden" name="transactionId" value={edit.transactionId} />
          <input type="hidden" name="type" value={type} />
          <p className="text-sm text-ink-muted">
            Jenis: <span className="font-semibold text-ink">{isExpense ? "Pengeluaran" : "Pemasukan"}</span> (tidak bisa diubah)
          </p>
        </>
      ) : (
        <Segmented name="type" label="Jenis" options={TYPE_OPTIONS} value={type} onChange={setType} />
      )}

      {isSplit ? (
        <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" aria-label="Item struk">
          <h2 className="font-semibold">Item struk</h2>
          {lines.map((l, i) => (
            <div key={l.key} className="flex flex-col gap-2 border-b border-border pb-3 last:border-b-0">
              <div className="flex gap-2">
                <input
                  aria-label={`Nama item ${i + 1}`}
                  value={l.name}
                  onChange={(e) => updateLine(l.key, { name: e.target.value })}
                  placeholder="Nama item"
                  maxLength={80}
                  className={`${inputClass} min-w-0 flex-1`}
                />
                <MoneyInput
                  aria-label={`Harga item ${i + 1}`}
                  value={l.amount}
                  onValueChange={(amount) => updateLine(l.key, { amount })}
                  className={`${inputClass} w-32`}
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Ditanggung oleh, item ${i + 1}`}
                  value={l.borneBy}
                  onChange={(e) => updateLine(l.key, { borneBy: e.target.value })}
                  className={`${inputClass} flex-1`}
                >
                  {ITEM_BEARER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {lines.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    className="h-12 rounded-full border border-border px-4 text-sm"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLines((ls) => [...ls, newLine()])}
            className={buttonSecondaryClass}
          >
            Tambah item
          </button>
          <Field label="Pajak dan service (opsional)" hint="Dibagi sesuai porsi tiap item">
            <MoneyInput value={tax} onValueChange={setTax} />
          </Field>
          <Field label="Diskon (opsional)" hint="Dibagi sesuai porsi tiap item">
            <MoneyInput value={discount} onValueChange={setDiscount} />
          </Field>
          <input type="hidden" name="tax" value={tax} />
          <input type="hidden" name="discount" value={discount} />
          <input
            type="hidden"
            name="items"
            value={JSON.stringify(lines.map(({ name, amount, borneBy: b }) => ({ name, amount, borneBy: b })))}
          />
          <p className="flex items-baseline justify-between">
            <span className="text-sm text-ink-muted">Total struk</span>
            <span className="text-xl font-bold">{formatRupiah(Math.max(parsedTotal, 0))}</span>
          </p>
        </section>
      ) : (
        <Field label="Nominal" hint={scan ? <FlagHint flag={scan.flags.total_amount} /> : "Pemisah ribuan otomatis. Contoh: 87.000"}>
          <MoneyInput name="amount" required autoFocus={!edit && !scan} defaultValue={init?.amount} className={`${inputClass} ${flagRing(scan?.flags.total_amount)}`} />
        </Field>
      )}

      <Field label={isExpense ? "Dibayar dari akun" : "Masuk ke akun"} hint={scan?.accountSuggested ? "Dipilih dari metode bayar di gambar. Ganti bila salah." : undefined}>
        <select name="accountId" defaultValue={init?.accountId ?? accounts[0]?.id} className={inputClass}>
          {accountOptions}
        </select>
      </Field>

      {isExpense ? (
        <>
          <ChoiceGroup name="fundedBy" label="Dana siapa yang dipakai?" options={FUNDER_OPTIONS} value={fundedBy} onChange={setFundedBy} />
          <ChoiceGroup name="borneBy" label="Ditanggung siapa?" options={BEARER_OPTIONS} value={borneBy} onChange={setBorneBy} />
        </>
      ) : null}

      <Field label="Kategori">
        <CategorySelect key={type} categories={isExpense ? expenseCategories : incomeCategories} defaultValue={init?.categoryId ?? ""} />
      </Field>
      <Field label={isExpense ? "Merchant (opsional)" : "Sumber (opsional)"} hint={scan ? <FlagHint flag={scan.flags.merchant_name} /> : undefined}>
        <input name="merchantName" defaultValue={init?.merchantName} maxLength={80} placeholder={isExpense ? "Contoh: Kopi Tujuh" : "Contoh: PT Maju"} className={`${inputClass} ${flagRing(scan?.flags.merchant_name)}`} />
      </Field>
      <Field label="Tanggal" hint={scan ? <FlagHint flag={scan.flags.occurred_at} /> : undefined}>
        <input name="date" type="date" required defaultValue={init?.date || today} max={today} className={`${inputClass} ${flagRing(scan?.flags.occurred_at)}`} />
      </Field>
      <Field label="Catatan (opsional)">
        <input name="note" defaultValue={init?.note} maxLength={200} className={inputClass} />
      </Field>

      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Simpan
      </SubmitButton>
    </form>
  );
}
