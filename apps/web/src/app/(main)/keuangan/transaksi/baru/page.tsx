import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { jakartaDate } from "@/lib/ledger/dates";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { listCategories } from "@/lib/ledger/transactions";
import { TransactionForm } from "./transaction-form";

export const metadata: Metadata = { title: "Catat transaksi" };

export default async function Page() {
  const db = getDb() as unknown as Db;
  const [accounts, expenseCategories, incomeCategories] = await Promise.all([
    listAccounts(db),
    listCategories(db, "expense"),
    listCategories(db, "income"),
  ]);
  const options = accounts.map((a) => ({
    id: a.id,
    label: a.ownerPartyCode === "abid" ? a.name : `${a.name} (${PARTY_LABELS[a.ownerPartyCode ?? "pool"]})`,
    balance: a.balance,
  }));

  return (
    <>
      <PageHeader backHref="/keuangan" title="Catat transaksi" subtitle="Pengeluaran atau pemasukan" />
      {options.length === 0 ? (
        <EmptyState title="Belum ada akun" hint="Tambah akun dulu, lalu kembali ke sini." />
      ) : (
        <TransactionForm
          accounts={options}
          expenseCategories={expenseCategories}
          incomeCategories={incomeCategories}
          today={jakartaDate(new Date())}
        />
      )}
      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
