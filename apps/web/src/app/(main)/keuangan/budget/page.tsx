import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import {
  addMonths,
  type BudgetCategoryLine,
  type BudgetLine,
  type BudgetStatus,
  getBudgetOverview,
  monthStart,
} from "@/lib/budget/budget";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { jakartaDate } from "@/lib/ledger/dates";
import { listCategories } from "@/lib/ledger/transactions";
import { formatRupiah } from "@/lib/money";
import { AddCategoryBudgetForm, AmountForm, ClearForm, CopyForm, SharedShareForm } from "./budget-forms";

export const metadata: Metadata = { title: "Budget" };

const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const label = (month: string) => monthLabel.format(new Date(`${month}-01T00:00:00Z`));

const STATUS_TEXT: Record<BudgetStatus, { mark: string; text: string; bar: string }> = {
  ok: { mark: "", text: "", bar: "bg-primary" },
  warn: { mark: "!", text: "Hampir habis", bar: "bg-warn" },
  over: { mark: "✕", text: "Melebihi budget", bar: "bg-error" },
};

/** Progress with a number and a word next to the color, so status never relies on color alone. */
function Progress({ line }: { line: BudgetLine }) {
  const s = STATUS_TEXT[line.status];
  const width = Math.min(100, line.percent ?? (line.spent > 0 ? 100 : 0));
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, line.percent ?? 0)}
        aria-label="Terpakai"
        className="h-3 overflow-hidden rounded-full bg-surface-2"
      >
        <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${width}%` }} />
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span>
          {formatRupiah(line.spent)} dari {formatRupiah(line.amount)}
          {line.percent !== null ? ` (${line.percent}%)` : ""}
        </span>
        {s.text ? (
          <span className="font-semibold">
            <span aria-hidden>{s.mark} </span>
            {s.text}
          </span>
        ) : null}
      </p>
      <p className="text-xs text-ink-muted">
        {line.remaining >= 0 ? `Sisa ${formatRupiah(line.remaining)}` : `Lebih ${formatRupiah(-line.remaining)}`}
        {line.perDay !== null && line.remaining > 0 ? `, ${formatRupiah(line.perDay)} per hari` : ""}
      </p>
    </div>
  );
}

function CategoryRow({ c, month }: { c: BudgetCategoryLine; month: string }) {
  return (
    <li className={`flex flex-col gap-2 px-4 py-3 ${c.parentId ? "pl-8" : ""}`}>
      <p className="font-medium">{c.name}</p>
      {c.hasBudget ? (
        <Progress line={c} />
      ) : (
        <p className="text-sm text-ink-muted">Terpakai {formatRupiah(c.spent)}, belum ada budget</p>
      )}
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center text-sm underline">{c.hasBudget ? "Ubah budget" : "Atur budget"}</summary>
        <div className="flex flex-col gap-2 pt-2">
          <AmountForm month={month} categoryId={c.categoryId} current={c.hasBudget ? c.amount : null} label={`Budget ${c.name}`} />
          {c.hasBudget ? <ClearForm month={month} categoryId={c.categoryId} /> : null}
        </div>
      </details>
    </li>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const now = new Date();
  const requested = (await searchParams).bulan;
  const current = jakartaDate(now).slice(0, 7);
  const month = requested && monthStart(requested) ? requested : current;

  const db = getDb() as unknown as Db;
  const [overview, categories] = await Promise.all([getBudgetOverview(db, month, now), listCategories(db, "expense")]);

  const parents = overview.categories.filter((c) => !c.parentId);
  const rows = parents.flatMap((p) => [p, ...overview.categories.filter((c) => c.parentId === p.categoryId)]);
  // A child with spending whose parent has none still needs a row.
  const orphans = overview.categories.filter((c) => c.parentId && !parents.some((p) => p.categoryId === c.parentId));
  const budgeted = new Set(overview.categories.filter((c) => c.hasBudget).map((c) => c.categoryId));
  const addable = categories.filter((c) => !budgeted.has(c.id));
  const hasAnyBudget = overview.total !== null || budgeted.size > 0;

  return (
    <>
      <PageHeader backHref="/keuangan" title="Budget" subtitle="Hanya bagian yang kamu tanggung. Transfer tidak dihitung." />

      <nav aria-label="Pilih bulan" className="mb-4 flex items-center justify-between gap-2">
        <Link href={`/keuangan/budget?bulan=${addMonths(month, -1)}`} aria-label="Bulan sebelumnya" className="flex size-12 items-center justify-center rounded-full border border-border bg-surface">
          ‹
        </Link>
        <p className="text-center font-semibold">
          {label(month)}
          {month === current ? <span className="block text-xs font-normal text-ink-muted">bulan ini</span> : null}
        </p>
        <Link href={`/keuangan/budget?bulan=${addMonths(month, 1)}`} aria-label="Bulan berikutnya" className="flex size-12 items-center justify-center rounded-full border border-border bg-surface">
          ›
        </Link>
      </nav>

      <section className="mb-4 flex flex-col gap-3 rounded-lg bg-card-peach p-5 text-ink">
        <h2 className="font-semibold">Budget total</h2>
        {overview.total ? (
          <Progress line={overview.total} />
        ) : (
          <p className="text-sm">
            Belum ada budget total. Pengeluaran kamu bulan ini <strong>{formatRupiah(overview.spentTotal)}</strong>.
          </p>
        )}
        {overview.uncategorisedSpent > 0 ? <p className="text-xs">Termasuk {formatRupiah(overview.uncategorisedSpent)} tanpa kategori.</p> : null}
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center text-sm underline">{overview.total ? "Ubah budget total" : "Atur budget total"}</summary>
          <div className="flex flex-col gap-2 pt-2">
            <AmountForm month={month} categoryId={null} current={overview.total?.amount ?? null} label="Budget total" />
            {overview.total ? <ClearForm month={month} categoryId={null} /> : null}
          </div>
        </details>
      </section>

      {!hasAnyBudget ? (
        <div className="mb-4">
          <CopyForm month={month} />
        </div>
      ) : null}

      <section className="mb-6">
        <h2 className="mb-2 font-semibold">Per kategori</h2>
        {rows.length + orphans.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface px-4 py-6 text-center text-sm text-ink-muted">Belum ada pengeluaran atau budget kategori bulan ini.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {[...rows, ...orphans].map((c) => (
              <CategoryRow key={c.categoryId} c={c} month={month} />
            ))}
          </ul>
        )}
      </section>

      {addable.length > 0 ? (
        <section className="mb-6 rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Tambah budget kategori</h2>
          <AddCategoryBudgetForm month={month} options={addable.map((c) => ({ id: c.id, name: c.parentId ? `${categories.find((p) => p.id === c.parentId)?.name} / ${c.name}` : c.name }))} />
        </section>
      ) : null}

      <section className="mb-6 rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-3 font-semibold">Porsi pengeluaran bersama</h2>
        <SharedShareForm percent={overview.sharedPercent} />
      </section>

      <Link href="/keuangan" className="block py-3 text-center text-sm text-ink-muted">
        Kembali ke keuangan
      </Link>
    </>
  );
}
