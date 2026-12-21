import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { inputClass } from "@/components/ui/form";
import { getDb } from "@/lib/db";
import { PLACE_STATUS } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { formatRupiah, formatRupiahCompact } from "@/lib/money";
import { formatDistance } from "@/lib/places/geo";
import { PLACE_SORT_LABELS, PLACE_STATUS_LABELS } from "@/lib/places/labels";
import {
  listOrigins,
  listPlaceCategories,
  listPlaces,
  PLACE_SORTS,
  type PlaceFilters,
  type PlaceListItem,
  type PlaceSort,
} from "@/lib/places/places";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Tempat" };

type Search = { status?: string; kategori?: string; tag?: string; q?: string; urut?: string; asal?: string; jarak?: string };

const DISTANCE_OPTIONS = [1, 3, 5, 10, 25];

function parseFilters(s: Search): PlaceFilters {
  const status = PLACE_STATUS.find((v) => v === s.status);
  const sort = PLACE_SORTS.find((v) => v === s.urut) as PlaceSort | undefined;
  const km = Number(s.jarak);
  return {
    status,
    category: s.kategori || undefined,
    tag: s.tag || undefined,
    q: s.q?.trim() || undefined,
    sort,
    originId: s.asal || undefined,
    maxDistanceMeters: DISTANCE_OPTIONS.includes(km) ? km * 1000 : undefined,
  };
}

function PlaceCard({ p, originLabel }: { p: PlaceListItem; originLabel: (id: string) => string }) {
  const price =
    p.priceMin !== null && p.priceMax !== null
      ? `${formatRupiahCompact(p.priceMin)} - ${formatRupiahCompact(p.priceMax)}`
      : p.priceMin !== null
        ? `dari ${formatRupiahCompact(p.priceMin)}`
        : p.priceMax !== null
          ? `sampai ${formatRupiahCompact(p.priceMax)}`
          : null;
  return (
    <li>
      <Link href={`/tempat/${p.id}`} className="flex min-h-14 flex-col gap-1.5 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate font-semibold">{p.name}</p>
          <StatusBadge status={p.status} />
        </div>
        <p className="text-xs text-ink-muted">
          {[p.category, ...p.tags.slice(0, 3).map((t) => `#${t}`)].join(" · ")}
        </p>
        <p className="text-sm text-ink-muted">
          {[
            p.nearest ? `${formatDistance(p.nearest.meters)}, ${p.nearest.minutes} mnt dari ${originLabel(p.nearest.originId)}` : null,
            p.avgScore !== null ? `Skor ${p.avgScore.toFixed(1).replace(".", ",")}` : null,
            p.avgCostAmount !== null ? `Rata-rata ${formatRupiah(p.avgCostAmount)}` : price,
            p.visitCount > 0 ? `${p.visitCount}x kunjungan` : p.estimatedCost !== null ? `Rencana ${formatRupiah(p.estimatedCost)}` : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Belum ada kunjungan"}
        </p>
      </Link>
    </li>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const filters = parseFilters(search);
  const db = getDb() as unknown as Db;
  const [places, categories, origins, everything] = await Promise.all([
    listPlaces(db, filters),
    listPlaceCategories(db),
    listOrigins(db),
    listPlaces(db),
  ]);
  const originName = new Map(origins.map((o) => [o.id, o.name]));
  const filtered = Object.values(filters).some((v) => v !== undefined);
  const allTags = [...new Set(everything.flatMap((p) => p.tags))].sort();

  const statusHref = (status?: string) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(search)) if (v && k !== "status") params.set(k, v);
    if (status) params.set("status", status);
    const qs = params.toString();
    return qs ? `/tempat?${qs}` : "/tempat";
  };

  return (
    <>
      <PageHeader title="Tempat" subtitle="Wishlist, kunjungan, dan review" />

      <div className="mb-4 grid grid-cols-2 gap-3">
        <Link href="/tempat/baru" className="flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-ink">
          Tambah tempat
        </Link>
        <Link href="/tempat/kunjungan/baru" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold">
          Catat kunjungan
        </Link>
      </div>

      <nav aria-label="Filter status" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {[{ value: undefined, label: "Semua" }, ...PLACE_STATUS.map((s) => ({ value: s as string | undefined, label: PLACE_STATUS_LABELS[s] }))].map((o) => {
          const active = filters.status === o.value;
          return (
            <Link
              key={o.label}
              href={statusHref(o.value)}
              aria-current={active ? "true" : undefined}
              className={`flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm ${
                active ? "border-primary bg-primary font-semibold text-primary-ink" : "border-border bg-surface"
              }`}
            >
              {active ? <span aria-hidden>✓</span> : null}
              {o.label}
            </Link>
          );
        })}
      </nav>

      <details className="mb-4 rounded-lg border border-border bg-surface" open={Boolean(filters.category || filters.tag || filters.q || filters.sort || filters.originId || filters.maxDistanceMeters)}>
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">Cari, filter, dan urutkan</summary>
        <form method="get" className="flex flex-col gap-3 border-t border-border p-4">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
            Cari nama
            <input name="q" defaultValue={search.q ?? ""} className={inputClass} autoComplete="off" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
              Kategori
              <select name="kategori" defaultValue={filters.category ?? ""} className={inputClass}>
                <option value="">Semua</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
              Tag
              <select name="tag" defaultValue={filters.tag ?? ""} className={inputClass}>
                <option value="">Semua</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
            Urutkan
            <select name="urut" defaultValue={filters.sort ?? "recent"} className={inputClass}>
              {PLACE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {PLACE_SORT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {origins.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
                Jarak dari
                <select name="asal" defaultValue={filters.originId ?? ""} className={inputClass}>
                  <option value="">Titik terdekat</option>
                  {origins.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
                Maksimal
                <select name="jarak" defaultValue={filters.maxDistanceMeters ? String(filters.maxDistanceMeters / 1000) : ""} className={inputClass}>
                  <option value="">Berapa saja</option>
                  {DISTANCE_OPTIONS.map((km) => (
                    <option key={km} value={km}>
                      {km} km
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Mau lihat jarak? <Link href="/tempat/asal" className="underline">Tambah titik asal</Link> dulu.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Link href="/tempat" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-medium">
              Reset
            </Link>
            <button type="submit" className="h-12 rounded-full bg-primary font-semibold text-primary-ink">
              Terapkan
            </button>
          </div>
        </form>
      </details>

      {places.length === 0 ? (
        filtered ? (
          <EmptyState title="Tidak ada tempat yang cocok" hint="Longgarkan filter, atau tekan Reset." />
        ) : (
          <EmptyState title="Belum ada tempat" hint="Tambah tempat pertama, misalnya kafe yang ingin dicoba." />
        )
      ) : (
        <>
          <p className="mb-2 text-sm text-ink-muted">{places.length} tempat</p>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {places.map((p) => (
              <PlaceCard key={p.id} p={p} originLabel={(id) => originName.get(id) ?? "titik asal"} />
            ))}
          </ul>
        </>
      )}

      <Link href="/tempat/asal" className="mt-6 block py-3 text-center text-sm text-ink-muted underline">
        Atur titik asal untuk jarak ({origins.length})
      </Link>
    </>
  );
}
