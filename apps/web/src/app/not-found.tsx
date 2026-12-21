import { SearchX } from "lucide-react";
import Link from "next/link";
import { buttonPrimaryClass } from "@/components/ui/form";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <span aria-hidden className="flex size-16 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <SearchX size={32} strokeWidth={1.8} />
      </span>
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="text-sm text-ink-muted">Alamatnya salah atau datanya sudah dihapus.</p>
      <Link href="/keuangan" className={`${buttonPrimaryClass} mt-2 w-full`}>
        Kembali ke Keuangan
      </Link>
    </main>
  );
}
