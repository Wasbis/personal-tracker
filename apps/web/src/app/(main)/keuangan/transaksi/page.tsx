import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { REIMBURSEMENT_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/ledger/labels";
import { listTransactions } from "@/lib/ledger/transactions";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Transaksi" };

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export default async function Page({ searchParams }: { searchParams: Promise<{ lanjut?: string }> }) {
  const { lanjut } = await searchParams;
  const cursor = z.string().max(200).safeParse(lanjut).data;
  const { items, nextCursor } = await listTransactions(getDb() as unknown as Db, { cursor }).catch(() => ({
    items: [],
    nextCursor: null,
  }));

  return (
    <>
      <PageHeader title="Transaksi" subtitle="Terbaru di atas" />
      <Link
        href="/keuangan/transaksi/baru"
        className="mb-4 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-ink"
      >
        Catat transaksi
      </Link>

      {items.length === 0 ? (
        <EmptyState title="Belum ada transaksi" hint="Catat pengeluaran atau pemasukan pertama kamu." />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {items.map((t) => {
            const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
            const tone = t.type === "income" ? "text-income" : t.type === "expense" ? "text-expense" : "text-transfer";
            const reimb = REIMBURSEMENT_LABELS[t.reimbursementStatus];
            return (
              <li key={t.id}>
                <Link href={`/keuangan/transaksi/${t.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.merchantName ?? TRANSACTION_TYPE_LABELS[t.type] ?? t.type}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {dateFormat.format(t.occurredAt)}
                      {t.categoryName ? ` · ${t.categoryName}` : ""}
                      {t.accountName ? ` · ${t.accountName}` : ""}
                      {reimb ? ` · ${reimb}` : ""}
                    </p>
                  </div>
                  <p className={`shrink-0 font-semibold ${tone}`}>
                    {sign}
                    {formatRupiah(t.totalAmount)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {nextCursor ? (
        <Link
          href={`/keuangan/transaksi?lanjut=${nextCursor}`}
          className="mt-4 flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Lihat lebih lama
        </Link>
      ) : null}
      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Kembali ke Keuangan
      </Link>
    </>
  );
}
