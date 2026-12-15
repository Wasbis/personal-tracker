"use client";

import { EmptyState } from "@/components/ui/page-header";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col gap-3 pt-6">
      <EmptyState title="Tambah cepat gagal dimuat" hint="Periksa koneksi, lalu coba lagi." />
      <button onClick={reset} className="h-12 rounded-full bg-primary font-semibold text-primary-ink">
        Coba lagi
      </button>
    </div>
  );
}
