import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionLogo } from "@/components/ui/institution-logo";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts, summarizeAccounts, type AccountWithBalance, type PartyCode } from "@/lib/ledger/accounts";
import { ACCOUNT_TYPE_LABELS } from "@/lib/ledger/labels";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Keuangan" };

const GROUPS: Array<{ code: PartyCode; title: string; note?: string }> = [
  { code: "abid", title: "Akun Abid" },
  { code: "x", title: "Akun X" },
  { code: "pool", title: "Dana Bersama (virtual)", note: "Saldo negatif berarti setoran ke Dana Bersama belum dicatat." },
];

function AccountRow({ a }: { a: AccountWithBalance }) {
  const label = ACCOUNT_TYPE_LABELS[a.type as keyof typeof ACCOUNT_TYPE_LABELS] ?? a.type;
  return (
    <li>
      <Link href={`/keuangan/akun/${a.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {a.institutionName ? <InstitutionLogo name={a.institutionName} logoPath={a.institutionLogo} /> : null}
          <div className="min-w-0">
            <p className="truncate font-medium">{a.name}</p>
            <p className="truncate text-xs text-ink-muted">{a.institutionName ? `${a.institutionName} · ${label}` : label}</p>
          </div>
        </div>
        <p className="shrink-0 font-semibold">{formatRupiah(a.balance)}</p>
      </Link>
    </li>
  );
}

export default async function Page() {
  const accounts = await listAccounts(getDb() as unknown as Db);
  const summary = summarizeAccounts(accounts);
  const hasOwnAccounts = accounts.some((a) => a.ownerPartyCode === "abid");

  return (
    <>
      <PageHeader title="Keuangan" subtitle="Akun, transaksi, dan budget" />

      <section className="mb-4 flex flex-col gap-1 rounded-lg bg-card-mint p-5">
        <p className="text-sm text-ink-muted">Kekayaan bersih Abid</p>
        <p className="text-3xl font-bold">{formatRupiah(summary.netWorthAmount)}</p>
        <p className="text-xs text-ink-muted">Hanya akun Abid yang aktif. Kartu kredit mengurangi total.</p>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Link
          href="/keuangan/cepat"
          className="col-span-2 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-ink"
        >
          Tambah cepat
        </Link>
        <Link
          href="/keuangan/transaksi/baru"
          className="col-span-2 flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Catat lengkap (item, pajak, pemasukan)
        </Link>
        <Link
          href="/keuangan/akun/baru"
          className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Tambah akun
        </Link>
        <Link
          href="/keuangan/transfer"
          className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Transfer
        </Link>
        <Link
          href="/keuangan/transaksi"
          className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Semua transaksi
        </Link>
        <Link
          href="/keuangan/budget"
          className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold"
        >
          Budget
        </Link>
      </div>

      {!hasOwnAccounts ? (
        <div className="mb-6">
          <EmptyState title="Belum ada akun" hint="Tambah akun pertama, misalnya dompet tunai atau rekening bank." />
        </div>
      ) : null}

      {GROUPS.map(({ code, title, note }) => {
        const group = accounts.filter((a) => a.ownerPartyCode === code);
        if (group.length === 0) return null;
        return (
          <section key={code} className="mb-6">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-semibold">{title}</h2>
              <p className="text-sm text-ink-muted">{formatRupiah(summary.byParty[code])}</p>
            </div>
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
              {group.map((a) => (
                <AccountRow key={a.id} a={a} />
              ))}
            </ul>
            {note ? <p className="mt-2 text-xs text-ink-muted">{note}</p> : null}
          </section>
        );
      })}
    </>
  );
}
