import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listPlaceCategories, listPlaceTags } from "@/lib/places/places";
import { EMPTY_PLACE, PlaceForm } from "../place-form";

export const metadata: Metadata = { title: "Tambah tempat" };

export default async function Page() {
  const db = getDb() as unknown as Db;
  const [categories, tags] = await Promise.all([listPlaceCategories(db), listPlaceTags(db)]);
  return (
    <>
      <PageHeader backHref="/tempat" title="Tambah tempat" subtitle="Simpan tempat yang mau dicoba atau yang sudah pernah dikunjungi" />
      <PlaceForm initial={EMPTY_PLACE} knownCategories={categories} knownTags={tags} />
      <Link href="/tempat" className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
