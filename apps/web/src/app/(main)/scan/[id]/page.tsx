import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { jakartaDate } from "@/lib/ledger/dates";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { listCategories } from "@/lib/ledger/transactions";
import { formatRupiah } from "@/lib/money";
import { suggestAccount } from "@/lib/scan/draft";
import { getScanView } from "@/lib/scan/jobs";
import { TransactionForm, type TransactionFormInitial } from "../../keuangan/transaksi/baru/transaction-form";
import type { DuplicateView, ScanContext } from "./scan-panel";

export const metadata: Metadata = { title: "Konfirmasi scan" };

const when = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(d);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const db = getDb() as unknown as Db;
  const view = await getScanView(db, id.data);
  if (!view) notFound();
  if (view.status === "saved" && view.transactionId) redirect(`/keuangan/transaksi/${view.transactionId}`);
  if (view.status === "discarded") redirect("/scan");

  const [accounts, expenseCategories, incomeCategories] = await Promise.all([listAccounts(db), listCategories(db, "expense"), listCategories(db, "income")]);
  const options = accounts.map((a) => ({
    id: a.id,
    label: a.ownerPartyCode === "abid" ? a.name : `${a.name} (${PARTY_LABELS[a.ownerPartyCode ?? "pool"]})`,
    balance: a.balance,
  }));

  const draft = view.draft;
  const suggested = draft ? suggestAccount(draft.paymentMethod, options) : null;
  const prefill: Omit<TransactionFormInitial, "transactionId"> = {
    type: draft?.type ?? "expense",
    accountId: suggested?.id ?? null,
    categoryId: null,
    merchantName: draft?.merchantName ?? "",
    note: draft?.note ?? "",
    date: draft?.date ?? "",
    fundedBy: "abid",
    borneBy: "shared",
    amount: draft?.amount ?? "",
    lines: draft?.lines ?? [],
    tax: draft?.tax ?? "",
    discount: draft?.discount ?? "",
  };

  const duplicates: DuplicateView[] = view.duplicates.map((d) => ({
    id: d.transaction.id,
    level: d.level,
    reason: d.reason,
    merchant: d.transaction.merchantName ?? "Tanpa nama",
    amount: formatRupiah(d.transaction.totalAmount),
    when: when(d.transaction.occurredAt),
  }));

  const scan: ScanContext = {
    jobId: view.id,
    imageUrl: view.imageAttachmentId ? `/api/attachments/${view.imageAttachmentId}` : null,
    failureMessage: view.failureMessage,
    flags: view.validation?.flags ?? {},
    issues: (view.validation?.issues ?? []).map((i) => ({ code: i.code, severity: i.severity, message: i.message })),
    offerIgnoreItems: view.validation?.offerIgnoreItems ?? false,
    itemCount: draft?.lines.length ?? 0,
    duplicates,
    accountSuggested: suggested !== null,
  };

  return (
    <>
      <PageHeader backHref="/scan" title="Konfirmasi scan" subtitle="Periksa dulu, baru simpan" />
      {options.length === 0 ? (
        <EmptyState title="Belum ada akun" hint="Tambah akun dulu, lalu buka lagi scan ini dari Scan." />
      ) : (
      <TransactionForm
        accounts={options}
        expenseCategories={expenseCategories}
        incomeCategories={incomeCategories}
        today={jakartaDate(new Date())}
        scan={scan}
        scanPrefill={prefill}
      />
      )}
    </>
  );
}
