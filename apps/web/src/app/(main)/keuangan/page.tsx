import { ArrowLeftRight, ChartLine, History, Landmark, PiggyBank, Plus, ReceiptText, ScanLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionLogo } from "@/components/ui/institution-logo";
import { LinkRows, QuickActions } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState, HeroHeader, HeroSheet } from "@/components/ui/page-header";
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
      <HeroHeader title="Keuangan">
        <p className="text-sm text-hero-ink-muted">Kekayaan bersih Abid</p>
        <CountUp value={summary.netWorthAmount} className="text-4xl font-medium tracking-tight" />
        <p className="mt-2 text-xs text-hero-ink-muted">Hanya akun Abid yang aktif. Kartu kredit mengurangi total.</p>
      </HeroHeader>

      <HeroSheet>
        <QuickActions
          items={[
            { href: "/keuangan/cepat", label: "Catat", icon: Plus },
            { href: "/scan", label: "Scan", icon: ScanLine },
            { href: "/keuangan/transfer", label: "Transfer", icon: ArrowLeftRight },
            { href: "/keuangan/transaksi", label: "Riwayat", icon: History },
          ]}
        />

        <div className="mb-6">
          <LinkRows
            label="Menu keuangan"
            items={[
              { href: "/keuangan/transaksi/baru", label: "Catat lengkap", hint: "Item, pajak, pemasukan", icon: ReceiptText },
              { href: "/keuangan/budget", label: "Budget", hint: "Sisa bulan ini", icon: PiggyBank },
              { href: "/keuangan/laporan", label: "Laporan", hint: "Pengeluaran 6 bulan terakhir", icon: ChartLine },
              { href: "/keuangan/akun/baru", label: "Tambah akun", hint: "Rekening, dompet, kartu", icon: Landmark },
            ]}
          />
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
      </HeroSheet>
    </>
  );
}
