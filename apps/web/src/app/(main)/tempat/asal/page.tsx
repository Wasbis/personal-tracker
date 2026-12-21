import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listOrigins } from "@/lib/places/places";
import { NewOriginForm, OriginItem } from "./origin-forms";

export const metadata: Metadata = { title: "Titik asal" };

export default async function Page() {
  const origins = await listOrigins(getDb() as unknown as Db);
  return (
    <>
      <PageHeader backHref="/tempat" title="Titik asal" subtitle="Jarak tempat dihitung dari titik-titik ini (garis lurus)" />
      {origins.length === 0 ? (
        <div className="mb-4">
          <EmptyState title="Belum ada titik asal" hint="Tambah rumah atau kantor supaya jarak dan waktu tempuh muncul." />
        </div>
      ) : (
        <ul className="mb-4 flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {origins.map((o) => (
            <OriginItem key={o.id} origin={o} />
          ))}
        </ul>
      )}
      <NewOriginForm />
      <p className="mt-3 text-xs text-ink-muted">Jarak adalah garis lurus, jadi jarak tempuh sebenarnya biasanya lebih jauh. Waktu tempuh adalah perkiraan kasar.</p>
      <Link href="/tempat" className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Kembali ke tempat
      </Link>
    </>
  );
}
