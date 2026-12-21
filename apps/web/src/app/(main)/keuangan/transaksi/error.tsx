"use client";

import { PageError } from "@/components/ui/page-error";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <PageError title="Transaksi gagal dimuat" reset={reset} />;
}
