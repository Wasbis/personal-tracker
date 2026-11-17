import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Tempat" };

export default function Page() {
  return (
    <>
      <PageHeader title="Tempat" subtitle="Wishlist, kunjungan, dan review" />
      <EmptyState title="Belum ada tempat" hint="Fitur ini sedang dibangun." />
    </>
  );
}
