import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { getPlace, listPlaceCategories, listPlaceTags } from "@/lib/places/places";
import { PlaceForm } from "../../place-form";

export const metadata: Metadata = { title: "Ubah tempat" };

const text = (n: number | null) => (n === null ? "" : String(n));

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const db = getDb() as unknown as Db;
  const [p, categories, tags] = await Promise.all([getPlace(db, id.data), listPlaceCategories(db), listPlaceTags(db)]);
  if (!p) notFound();

  return (
    <>
      <PageHeader backHref="/tempat" title="Ubah tempat" subtitle={p.name} />
      <PlaceForm
        initial={{
          id: p.id,
          name: p.name,
          category: p.category,
          tags: p.tags,
          status: p.status,
          address: p.address ?? "",
          mapsUrl: p.mapsUrl ?? "",
          lat: text(p.lat),
          lng: text(p.lng),
          openingHours: p.openingHours ?? "",
          priceMin: text(p.priceMin),
          priceMax: text(p.priceMax),
          reason: p.reason ?? "",
          sourceRecommendation: p.sourceRecommendation ?? "",
          priority: text(p.priority ?? 3),
          estimatedCost: text(p.estimatedCost),
          plannedDate: p.plannedDate ?? "",
        }}
        knownCategories={categories}
        knownTags={tags}
      />
      <Link href={`/tempat/${p.id}`} className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
