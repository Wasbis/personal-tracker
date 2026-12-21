import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { getQuickDefaults, listTemplates } from "@/lib/ledger/quick";
import { getTransaction, listCategories } from "@/lib/ledger/transactions";
import { formatRupiah } from "@/lib/money";
import { QuickForm } from "./quick-form";
import { TemplateList, TemplateManage } from "./template-list";
import { UndoForm } from "./undo-form";
import { buttonPrimaryClass } from "@/components/ui/form";

export const metadata: Metadata = { title: "Tambah cepat" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; tpl?: string }> }) {
  const { ok, tpl } = await searchParams;
  const db = getDb() as unknown as Db;
  const savedId = z.uuid().safeParse(ok).data;

  const [accounts, categories, defaults, templates, saved] = await Promise.all([
    listAccounts(db),
    listCategories(db, "expense"),
    getQuickDefaults(db, new Date()),
    listTemplates(db),
    savedId ? getTransaction(db, savedId) : null,
  ]);

  const usable = accounts.filter((a) => a.ownerPartyCode);
  if (usable.length === 0) {
    return (
      <>
        <PageHeader backHref="/keuangan" title="Tambah cepat" />
        <EmptyState title="Belum ada akun" hint="Tambah akun dulu, lalu kembali ke sini." />
        <Link href="/keuangan/akun/baru" className={`${buttonPrimaryClass} mt-4`}>
          Tambah akun
        </Link>
      </>
    );
  }

  const defaultAccountId = usable.find((a) => a.id === defaults.lastAccountId)?.id ?? usable.find((a) => a.ownerPartyCode === "abid")?.id ?? usable[0].id;
  const frequent = defaults.frequentCategoryIds
    .map((id) => categories.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => ({ id: c.id, name: c.name }));
  const others = categories.map((c) => ({ id: c.id, name: c.name }));
  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const templateViews = templates.map((t) => ({ id: t.id, name: t.name, totalAmount: t.totalAmount, accountName: accountName(t.paidFromAccountId) }));

  return (
    <>
      <PageHeader backHref="/keuangan" title="Tambah cepat" subtitle="Nominal, kategori, simpan" />

      {saved ? (
        <section role="status" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-success/50 bg-success/10 p-4">
          <div className="min-w-0">
            <p className="font-semibold">Tersimpan: {formatRupiah(saved.totalAmount)}</p>
            <p className="truncate text-xs text-ink-muted">
              {[saved.merchantName, saved.categoryName, saved.accountName].filter(Boolean).join(" · ")}
            </p>
            <Link href={`/keuangan/transaksi/${saved.id}`} className="inline-flex min-h-12 items-center text-sm underline">
              Lihat detail
            </Link>
            {tpl === "gagal" ? <p className="text-xs text-warn">Template tidak tersimpan (penuh atau nama kosong).</p> : null}
          </div>
          <UndoForm id={saved.id} />
        </section>
      ) : null}

      {templateViews.length > 0 ? <TemplateList templates={templateViews} /> : null}

      <QuickForm
        accounts={usable.map((a) => ({ id: a.id, name: a.name, ownerCode: a.ownerPartyCode as "abid" | "x" | "pool" }))}
        frequent={frequent}
        others={others}
        defaultAccountId={defaultAccountId}
      />

      {templateViews.length > 0 ? <TemplateManage templates={templateViews} /> : null}

      <Link href="/keuangan/transaksi/baru" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Butuh item, pajak, atau pemasukan? Pakai form lengkap
      </Link>
      <Link href="/keuangan" className="flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Kembali ke Keuangan
      </Link>
    </>
  );
}
