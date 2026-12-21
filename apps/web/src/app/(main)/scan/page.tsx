import { ScanLine } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Scan" };

export default function Page() {
  return (
    <>
      <PageHeader title="Scan" subtitle="Baca struk dan screenshot" />
      <EmptyState icon={<ScanLine size={28} strokeWidth={1.8} />} title="Belum bisa scan" hint="Fitur ini sedang dibangun." />
    </>
  );
}
