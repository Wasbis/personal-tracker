import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { getReviewsForVisit, listParameters } from "@/lib/places/reviews";
import { getVisit } from "@/lib/places/visits";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Review kunjungan" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ oleh?: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const reviewer = (await searchParams).oleh === "x" ? "x" : "abid";
  const db = getDb() as unknown as Db;
  const v = await getVisit(db, id.data);
  if (!v) notFound();
  const [parameters, reviews] = await Promise.all([listParameters(db), getReviewsForVisit(db, v.id)]);
  const existing = reviews.find((r) => r.reviewer === reviewer);

  // Parameters turned off later still show for a review that already scored them.
  const scored = new Set(existing?.scores.map((s) => s.parameterId));
  const all = existing ? [...parameters, ...(await listParameters(db, { includeInactive: true })).filter((p) => !p.active && scored.has(p.id))] : parameters;

  return (
    <>
      <PageHeader backHref="/tempat" title={`Review ${PARTY_LABELS[reviewer]}`} subtitle={v.placeName} />
      <nav aria-label="Pilih penilai" className="mb-4 flex gap-2">
        {(["abid", "x"] as const).map((who) => (
          <Link
            key={who}
            href={`/tempat/kunjungan/${v.id}/review?oleh=${who}`}
            aria-current={reviewer === who ? "true" : undefined}
            className={`flex min-h-12 items-center gap-1.5 rounded-full border px-4 ${
              reviewer === who ? "border-primary bg-primary font-semibold text-primary-ink" : "border-border bg-surface"
            }`}
          >
            {reviewer === who ? <span aria-hidden>✓</span> : null}
            {PARTY_LABELS[who]}
          </Link>
        ))}
      </nav>
      {all.length === 0 ? (
        <EmptyState title="Belum ada parameter review" hint="Tambah parameter di Pengaturan, Parameter review." />
      ) : (
        <ReviewForm
          key={reviewer}
          visitId={v.id}
          placeId={v.placeId}
          reviewer={reviewer}
          parameters={all.map((p) => ({ id: p.id, name: p.name, weight: p.weight }))}
          initial={{
            scores: Object.fromEntries((existing?.scores ?? []).map((s) => [s.parameterId, s.score])),
            pros: existing?.pros ?? "",
            cons: existing?.cons ?? "",
            suitableFor: (existing?.suitableFor ?? []).join(", "),
          }}
        />
      )}
      <Link href={`/tempat/${v.placeId}`} className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Lewati, kembali ke tempat
      </Link>
    </>
  );
}
