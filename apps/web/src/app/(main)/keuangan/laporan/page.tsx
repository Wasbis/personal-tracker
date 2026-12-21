import { ArrowDown, ArrowUp } from "lucide-react";
import type { Metadata } from "next";
import { LineChart } from "@/components/charts/line-chart";
import { StatCard } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getSharedSharePercent, monthlySpent, recentMonths, shortMonthLabel } from "@/lib/budget/budget";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { jakartaDate } from "@/lib/ledger/dates";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Laporan" };

const MONTHS = 6;

export default async function Page() {
  const db = getDb() as unknown as Db;
  const current = jakartaDate(new Date()).slice(0, 7);
  const months = recentMonths(current, MONTHS);
  const percent = await getSharedSharePercent(db);
  const spent = await Promise.all(months.map((m) => monthlySpent(db, m, percent)));
  const points = months.map((m, i) => ({ label: shortMonthLabel(m), value: spent[i].total }));
  const thisMonth = points[points.length - 1].value;
  const lastMonth = points[points.length - 2]?.value ?? 0;
  const hasData = points.some((p) => p.value > 0);

  return (
    <>
      <PageHeader backHref="/keuangan" title="Laporan" subtitle={`Pengeluaran bagian Abid, ${MONTHS} bulan terakhir`} />

      {hasData ? (
        <>
          <section aria-label="Ringkasan" className="mb-6 grid grid-cols-2 gap-3">
            <StatCard tone="brand" label="Bulan ini" value={formatRupiah(thisMonth)} icon={ArrowUp} />
            <StatCard tone="deep" label="Bulan lalu" value={formatRupiah(lastMonth)} icon={ArrowDown} />
          </section>
          <section aria-label="Grafik pengeluaran" className="rounded-lg border border-border bg-surface p-4">
            <LineChart points={points} ariaLabel={`Pengeluaran bagian Abid per bulan, ${MONTHS} bulan terakhir`} />
          </section>
          <p className="mt-3 text-xs text-ink-muted">Sama dengan hitungan Budget: porsi Abid, transfer tidak dihitung, pengeluaran Pribadi X tidak ikut.</p>
        </>
      ) : (
        <EmptyState title="Data belum cukup" hint="Catat beberapa pengeluaran, lalu grafik muncul di sini." />
      )}
    </>
  );
}
