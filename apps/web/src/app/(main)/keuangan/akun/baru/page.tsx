import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { AccountForm } from "./account-form";

export const metadata: Metadata = { title: "Tambah akun" };

export default function Page() {
  return (
    <>
      <PageHeader title="Tambah akun" subtitle="Tunai, bank, e-wallet, atau kartu kredit" />
      <AccountForm />
      <Link href="/keuangan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
