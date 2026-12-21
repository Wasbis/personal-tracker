import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { getAccount, recentEntries } from "@/lib/ledger/accounts";
import { ACCOUNT_TYPE_LABELS, PARTY_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/ledger/labels";
import { formatRupiah } from "@/lib/money";
import { ArchiveForm } from "./archive-form";
import { buttonPrimaryClass } from "@/components/ui/form";

export const metadata: Metadata = { title: "Detail akun" };

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();

  const db = getDb() as unknown as Db;
  const acc = await getAccount(db, parsed.data);
  if (!acc) notFound();
  const entries = await recentEntries(db, acc.id);
  const typeLabel = ACCOUNT_TYPE_LABELS[acc.type as keyof typeof ACCOUNT_TYPE_LABELS] ?? acc.type;
  const owner = PARTY_LABELS[acc.ownerPartyCode ?? "pool"];

  return (
    <>
      <PageHeader backHref="/keuangan" title={acc.name} subtitle={`${typeLabel} · ${owner}${acc.archived ? " · Diarsipkan" : ""}`} />

      <section className="mb-4 flex flex-col gap-1 rounded-lg bg-card-sky p-5">
        <p className="text-sm text-ink-muted">Saldo</p>
        <p className="text-3xl font-bold">{formatRupiah(acc.balance)}</p>
        <p className="text-xs text-ink-muted">Saldo awal {formatRupiah(acc.openingBalance)}</p>
      </section>

      {!acc.archived ? (
        <Link
          href={`/keuangan/transfer?dari=${acc.id}`}
          className={`${buttonPrimaryClass} mb-6`}
        >
          Transfer dari akun ini
        </Link>
      ) : null}

      <h2 className="mb-2 font-semibold">Riwayat</h2>
      {entries.length === 0 ? (
        <EmptyState title="Belum ada transaksi" hint="Transfer dan transaksi di akun ini akan muncul di sini." />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {entries.map((e) => (
            <li key={`${e.transactionId}-${e.amount}`} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {TRANSACTION_TYPE_LABELS[e.type] ?? e.type}
                  {e.counterpartName ? ` · ${e.amount < 0 ? "ke" : "dari"} ${e.counterpartName}` : ""}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {dateFormat.format(e.occurredAt)}
                  {e.note ? ` · ${e.note}` : ""}
                </p>
              </div>
              <p className={`shrink-0 font-semibold ${e.amount < 0 ? "text-expense" : "text-income"}`}>
                {e.amount > 0 ? "+" : ""}
                {formatRupiah(e.amount)}
              </p>
            </li>
          ))}
        </ul>
      )}

      {acc.ownerPartyCode !== "pool" ? (
        <section className="mt-6">
          <ArchiveForm id={acc.id} archived={acc.archived} />
        </section>
      ) : null}

      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Kembali ke Keuangan
      </Link>
    </>
  );
}
