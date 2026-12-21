import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listInstitutions } from "@/lib/institutions";
import { PageHeader } from "@/components/ui/page-header";
import { AccountForm } from "./account-form";

export const metadata: Metadata = { title: "Tambah akun" };

export default async function Page({ searchParams }: { searchParams: Promise<{ diajukan?: string }> }) {
  const institutions = await listInstitutions(getDb() as unknown as Db);
  const submitted = (await searchParams).diajukan === "1";
  return (
    <>
      <PageHeader backHref="/keuangan" title="Tambah akun" subtitle="Tunai, bank, e-wallet, atau kartu kredit" />
      {submitted ? (
        <p role="status" className="mb-4 rounded-lg border border-border bg-surface p-4 text-sm">
          Permintaan terkirim. Kamu bisa lanjut membuat akun tanpa memilih bank dulu.
        </p>
      ) : null}
      <AccountForm institutions={institutions} />
      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
