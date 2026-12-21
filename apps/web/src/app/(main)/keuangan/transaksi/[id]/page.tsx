import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { BORNE_BY_LABELS, PARTY_LABELS, REIMBURSEMENT_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/ledger/labels";
import { getTransaction } from "@/lib/ledger/transactions";
import { formatRupiah } from "@/lib/money";
import { DeleteForm } from "./delete-form";
import { buttonSecondaryClass } from "@/components/ui/form";

export const metadata: Metadata = { title: "Detail transaksi" };

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();
  const t = await getTransaction(getDb() as unknown as Db, parsed.data);
  if (!t) notFound();

  const editable = t.type === "expense" || t.type === "income";

  return (
    <>
      <PageHeader backHref="/keuangan/transaksi" title={t.merchantName ?? TRANSACTION_TYPE_LABELS[t.type] ?? t.type} subtitle={dateFormat.format(t.occurredAt)} />

      <section className="mb-4 flex flex-col gap-1 rounded-lg bg-card-peach p-5">
        <p className="text-sm text-ink-muted">{TRANSACTION_TYPE_LABELS[t.type] ?? t.type}</p>
        <p className="text-3xl font-bold">{formatRupiah(t.totalAmount)}</p>
        <p className="text-xs text-ink-muted">
          {[t.categoryName, t.accountName, t.note].filter(Boolean).join(" · ") || "Tanpa kategori"}
        </p>
      </section>

      {t.type === "expense" ? (
        <dl className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
          <div>
            <dt className="text-ink-muted">Dana siapa</dt>
            <dd className="font-semibold">{t.fundedBy ? PARTY_LABELS[t.fundedBy] : "-"}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Ditanggung</dt>
            <dd className="font-semibold">{BORNE_BY_LABELS[t.borneBy ?? ""] ?? "-"}</dd>
          </div>
        </dl>
      ) : null}

      {t.items.length > 0 ? (
        <section className="mb-4">
          <h2 className="mb-2 font-semibold">Item</h2>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {t.items.map((i, n) => (
              <li key={n} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate">{i.name}</p>
                  <p className="text-xs text-ink-muted">{BORNE_BY_LABELS[i.borneBy] ?? i.borneBy}</p>
                </div>
                <p className="shrink-0 font-semibold">{formatRupiah(i.lineAmount)}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {t.reimbursements.length > 0 ? (
        <section className="mb-4">
          <h2 className="mb-2 font-semibold">Perlu diganti</h2>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {t.reimbursements.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate">
                    {PARTY_LABELS[r.debtor]} ke {PARTY_LABELS[r.creditor]}
                  </p>
                  <p className="text-xs text-ink-muted">{REIMBURSEMENT_LABELS[r.status] ?? r.status}</p>
                </div>
                <p className="shrink-0 font-semibold text-owed-pending">{formatRupiah(r.amount)}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mb-6">
        <h2 className="mb-2 font-semibold">Pembukuan</h2>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {t.ledger.map((e, n) => (
            <li key={n} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="truncate">{e.accountName}</span>
              <span className={`shrink-0 font-semibold ${e.amount < 0 ? "text-expense" : "text-income"}`}>
                {e.amount > 0 ? "+" : ""}
                {formatRupiah(e.amount)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {editable ? (
        <Link
          href={`/keuangan/transaksi/${t.id}/ubah`}
          className={`${buttonSecondaryClass} mb-3`}
        >
          Ubah transaksi
        </Link>
      ) : null}
      {editable ? <DeleteForm id={t.id} /> : null}
      <Link href="/keuangan/transaksi" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Kembali ke daftar
      </Link>
    </>
  );
}
