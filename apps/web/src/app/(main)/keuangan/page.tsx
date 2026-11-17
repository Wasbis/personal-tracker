import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Keuangan" };

export default function Page() {
  return (
    <>
      <PageHeader title="Keuangan" subtitle="Akun, transaksi, dan budget" />
      <EmptyState title="Belum ada transaksi" hint="Fitur ini sedang dibangun." />
    </>
  );
}
