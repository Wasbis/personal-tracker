import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="text-sm text-ink-muted">Alamatnya salah atau datanya sudah dihapus.</p>
      <Link href="/keuangan" className="mt-2 flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-ink">
        Kembali ke Keuangan
      </Link>
    </main>
  );
}
