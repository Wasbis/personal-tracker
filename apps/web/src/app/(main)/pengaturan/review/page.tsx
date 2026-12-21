import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listParameters } from "@/lib/places/reviews";
import { NewParameterForm, ParameterRow, RecalculateForm } from "./parameter-forms";

export const metadata: Metadata = { title: "Parameter review" };

export default async function Page() {
  const parameters = await listParameters(getDb() as unknown as Db, { includeInactive: true });
  return (
    <>
      <PageHeader backHref="/pengaturan" title="Parameter review" subtitle="Skor total = rata-rata berbobot dari parameter yang dinilai" />
      <p className="mb-4 rounded-lg border border-border bg-surface p-4 text-sm text-ink-muted">
        Mengubah bobot tidak mengubah review yang sudah ada. Pakai &quot;Hitung ulang&quot; di bawah bila mau menerapkan bobot baru ke semuanya.
      </p>
      <ul className="mb-4 flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {parameters.map((p) => (
          <ParameterRow key={p.id} p={p} />
        ))}
      </ul>
      <div className="mb-4">
        <NewParameterForm />
      </div>
      <RecalculateForm />
      <Link href="/pengaturan" className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Kembali ke pengaturan
      </Link>
    </>
  );
}
