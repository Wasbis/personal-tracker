import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Perlu diganti" };

export default function Page() {
  return (
    <>
      <PageHeader title="Perlu diganti" subtitle="Piutang antara Abid, X, dan Dana Bersama" />
      <EmptyState title="Semua sudah impas" hint="Fitur ini sedang dibangun." />
    </>
  );
}
