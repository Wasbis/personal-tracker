import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { jakartaDate } from "@/lib/ledger/dates";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { TransferForm } from "./transfer-form";

export const metadata: Metadata = { title: "Transfer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ dari?: string }> }) {
  const [{ dari }, accounts] = await Promise.all([searchParams, listAccounts(getDb() as unknown as Db)]);
  const options = accounts.map((a) => ({
    id: a.id,
    label: a.ownerPartyCode === "abid" ? a.name : `${a.name} (${PARTY_LABELS[a.ownerPartyCode ?? "pool"]})`,
    balance: a.balance,
  }));

  return (
    <>
      <PageHeader backHref="/keuangan" title="Transfer" subtitle="Pindah uang antar akun. Tidak dihitung sebagai pengeluaran." />
      {options.length < 2 ? (
        <EmptyState title="Butuh minimal dua akun" hint="Tambah akun dulu, lalu kembali ke sini." />
      ) : (
        <TransferForm accounts={options} today={jakartaDate(new Date())} defaultFromId={dari} />
      )}
      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
