import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { jakartaDate } from "@/lib/ledger/dates";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { getTransaction, listCategories } from "@/lib/ledger/transactions";
import { formatMoneyInput } from "@/lib/money";
import { TransactionForm, type TransactionFormInitial } from "../../baru/transaction-form";

export const metadata: Metadata = { title: "Ubah transaksi" };

// Tax and discount are stored as items with these names (D-032).
const TAX_NAME = "Pajak dan service";
const DISCOUNT_NAME = "Diskon";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();
  const db = getDb() as unknown as Db;
  const t = await getTransaction(db, parsed.data);
  if (!t || (t.type !== "expense" && t.type !== "income")) notFound();

  const back = (
    <Link href={`/keuangan/transaksi/${t.id}`} className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
      Batal
    </Link>
  );

  if (t.reimbursements.some((r) => r.settledAmount > 0)) {
    return (
      <>
        <PageHeader backHref="/keuangan/transaksi" title="Ubah transaksi" />
        <EmptyState
          title="Tidak bisa diubah"
          hint="Transaksi ini sudah punya pelunasan piutang. Batalkan pelunasannya dulu, lalu ubah."
        />
        {back}
      </>
    );
  }

  const [accounts, expenseCategories, incomeCategories] = await Promise.all([
    listAccounts(db, { includeArchived: true }),
    listCategories(db, "expense"),
    listCategories(db, "income"),
  ]);
  // Archived accounts stay hidden unless this very transaction already uses one.
  const options = accounts
    .filter((a) => !a.archived || a.id === t.accountId)
    .map((a) => ({
      id: a.id,
      label: `${a.ownerPartyCode === "abid" ? a.name : `${a.name} (${PARTY_LABELS[a.ownerPartyCode ?? "pool"]})`}${a.archived ? " (diarsipkan)" : ""}`,
      balance: a.balance,
    }));

  const lineItems = t.items.filter((i) => i.name !== TAX_NAME && i.name !== DISCOUNT_NAME);
  const tax = t.items.find((i) => i.name === TAX_NAME);
  const discount = t.items.find((i) => i.name === DISCOUNT_NAME);
  const money = (n: number) => formatMoneyInput(String(Math.abs(n)));

  const edit: TransactionFormInitial = {
    transactionId: t.id,
    type: t.type,
    accountId: t.accountId,
    categoryId: t.categoryId,
    merchantName: t.merchantName ?? "",
    note: t.note ?? "",
    date: jakartaDate(t.occurredAt),
    fundedBy: t.fundedBy ?? "abid",
    borneBy: t.borneBy ?? "shared",
    amount: money(t.totalAmount),
    lines: lineItems.map((i) => ({ name: i.name, amount: money(i.lineAmount), borneBy: i.borneBy })),
    tax: tax ? money(tax.lineAmount) : "",
    discount: discount ? money(discount.lineAmount) : "",
  };

  return (
    <>
      <PageHeader backHref="/keuangan/transaksi" title="Ubah transaksi" subtitle="Saldo dan piutang dihitung ulang setelah disimpan" />
      <TransactionForm
        accounts={options}
        expenseCategories={expenseCategories}
        incomeCategories={incomeCategories}
        today={jakartaDate(new Date())}
        edit={edit}
      />
      {back}
    </>
  );
}
