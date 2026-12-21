"use client";

import { PageError } from "@/components/ui/page-error";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <PageError title="Tambah cepat gagal dimuat" reset={reset} />;
}
