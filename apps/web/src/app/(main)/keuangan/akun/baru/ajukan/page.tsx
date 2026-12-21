import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Ajukan bank atau dompet" };

export default function Page() {
  return (
    <>
      <PageHeader backHref="/keuangan/akun/baru" title="Ajukan bank atau dompet" subtitle="Yang belum ada di daftar akan ditinjau pemilik aplikasi" />
      <RequestForm />
      <Link href="/keuangan/akun/baru" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
