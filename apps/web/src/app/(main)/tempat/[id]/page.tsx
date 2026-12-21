import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DeleteButton } from "@/components/ui/delete-button";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { formatRupiah } from "@/lib/money";
import { formatDistance } from "@/lib/places/geo";
import { VISIT_PURPOSE_LABELS } from "@/lib/places/labels";
import { getPlace } from "@/lib/places/places";
import { placeScoreSummary } from "@/lib/places/reviews";
import { listVisitsForPlace, summarizeVisits } from "@/lib/places/visits";
import { deletePlaceAction, deleteVisitAction } from "../actions";
import { StatusBadge } from "../status-badge";

export const metadata: Metadata = { title: "Detail tempat" };

const visitDate = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const planDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const score = (n: number | null) => (n === null ? "-" : n.toFixed(1).replace(".", ","));

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const db = getDb() as unknown as Db;
  const p = await getPlace(db, id.data);
  if (!p) notFound();
  const [visits, scores] = await Promise.all([listVisitsForPlace(db, p.id), placeScoreSummary(db, p.id)]);
  const stats = summarizeVisits(visits);
  const photos = visits.flatMap((v) => v.photoIds);
  const mapsHref = p.mapsUrl ?? (p.lat !== null && p.lng !== null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : null);
  const price =
    p.priceMin !== null && p.priceMax !== null ? `${formatRupiah(p.priceMin)} - ${formatRupiah(p.priceMax)}` : p.priceMin !== null ? `Mulai ${formatRupiah(p.priceMin)}` : null;

  return (
    <>
      <PageHeader title={p.name} subtitle={[p.category, ...p.tags.map((t) => `#${t}`)].join(" · ")} />

      <section className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={p.status} />
          {price ? <span className="text-sm text-ink-muted">{price}</span> : null}
        </div>
        {p.address ? <p className="text-sm">{p.address}</p> : null}
        {p.openingHours ? <p className="text-sm text-ink-muted">Buka: {p.openingHours}</p> : null}
        {p.distances.length > 0 ? (
          <ul className="text-sm text-ink-muted">
            {p.distances.map((d) => (
              <li key={d.originId}>
                {formatDistance(d.meters)} dari {d.originName}, sekitar {d.minutes} mnt
              </li>
            ))}
          </ul>
        ) : p.lat === null ? (
          <p className="text-sm text-ink-muted">Belum ada koordinat, jadi jarak belum bisa dihitung.</p>
        ) : (
          <p className="text-sm text-ink-muted">
            Jarak muncul setelah <Link href="/tempat/asal" className="underline">titik asal</Link> ditambah.
          </p>
        )}
        {mapsHref ? (
          <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold">
            Buka Maps
          </a>
        ) : null}
        {p.reason ? <p className="text-sm"><span className="text-ink-muted">Alasan: </span>{p.reason}</p> : null}
        {p.sourceRecommendation ? <p className="text-sm"><span className="text-ink-muted">Sumber: </span>{p.sourceRecommendation}</p> : null}
        {p.priority !== null ? (
          <p className="text-sm text-ink-muted">
            Rencana: prioritas {p.priority}/5
            {p.estimatedCost !== null ? `, perkiraan ${formatRupiah(p.estimatedCost)}` : ""}
            {p.plannedDate ? `, ${planDate.format(new Date(`${p.plannedDate}T00:00:00Z`))}` : ""}
          </p>
        ) : null}
      </section>

      <section className="mb-4 flex flex-col gap-2 rounded-lg bg-card-mint p-5 text-ink" aria-label="Ringkasan skor dan biaya">
        {scores.overall === null && stats.avgAmount === null ? (
          <p className="text-sm">Belum ada skor atau biaya. Catat kunjungan pertama untuk mengisinya.</p>
        ) : (
          <>
            <p className="text-sm">
              Skor rata-rata <strong className="text-2xl">{score(scores.overall)}</strong>
              <span className="text-xs"> ({scores.reviewCount} review, {stats.visitCount} kunjungan)</span>
            </p>
            <p className="text-sm">
              {PARTY_LABELS.abid} {score(scores.abid)} | {PARTY_LABELS.x} {score(scores.x)}
            </p>
            <p className="text-sm">
              Biaya rata-rata per kunjungan <strong>{stats.avgAmount === null ? "-" : formatRupiah(stats.avgAmount)}</strong>
              <span className="text-xs"> ({stats.costedCount} dengan transaksi)</span>
            </p>
          </>
        )}
      </section>

      <Link href={`/tempat/kunjungan/baru?tempat=${p.id}`} className="mb-6 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-ink">
        Catat kunjungan
      </Link>

      <section className="mb-6">
        <h2 className="mb-2 font-semibold">Kunjungan</h2>
        {visits.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface px-4 py-6 text-center text-sm text-ink-muted">Belum pernah dikunjungi.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {visits.map((v) => (
              <li key={v.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{visitDate.format(v.visitedAt)}</p>
                    <p className="text-xs text-ink-muted">
                      {[v.purpose ? VISIT_PURPOSE_LABELS[v.purpose as keyof typeof VISIT_PURPOSE_LABELS] : null, v.companions.length > 0 ? `bareng ${v.companions.join(", ")}` : null]
                        .filter(Boolean)
                        .join(" · ") || "Tanpa keterangan"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold">{v.costAmount === null ? "Tanpa transaksi" : formatRupiah(v.costAmount)}</p>
                    <p className="text-xs text-ink-muted">Skor {score(v.avgScore)}</p>
                  </div>
                </div>
                {v.menuOrdered ? <p className="text-sm"><span className="text-ink-muted">Menu: </span>{v.menuOrdered}</p> : null}
                {v.note ? <p className="text-sm text-ink-muted">{v.note}</p> : null}
                {v.photoIds.length > 0 ? (
                  <ul className="flex gap-2 overflow-x-auto" aria-label="Foto kunjungan">
                    {v.photoIds.map((photo) => (
                      <li key={photo} className="shrink-0">
                        <a href={`/api/attachments/${photo}`} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- private route, no optimizer needed */}
                          <img src={`/api/attachments/${photo}`} alt="Foto kunjungan" loading="lazy" className="size-24 rounded-sm object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {(["abid", "x"] as const).map((who) => (
                    <Link
                      key={who}
                      href={`/tempat/kunjungan/${v.id}/review?oleh=${who}`}
                      className="flex min-h-12 items-center rounded-full border border-border bg-surface-2 px-4 text-sm font-medium"
                    >
                      {v.reviewers.includes(who) ? `Ubah review ${PARTY_LABELS[who]}` : `Review ${PARTY_LABELS[who]}`}
                    </Link>
                  ))}
                  {v.transactionId ? (
                    <Link href={`/keuangan/transaksi/${v.transactionId}`} className="flex min-h-12 items-center rounded-full border border-border bg-surface-2 px-4 text-sm font-medium">
                      Lihat transaksi
                    </Link>
                  ) : null}
                </div>
                <DeleteButton
                  action={deleteVisitAction}
                  id={v.id}
                  label="Hapus kunjungan"
                  confirmText="Hapus kunjungan ini? Transaksi yang tertaut tidak ikut terhapus."
                  className="min-h-12 self-start rounded-full px-2 text-sm text-error underline disabled:opacity-60"
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {photos.length > 0 ? (
        <section className="mb-6">
          <h2 className="mb-2 font-semibold">Semua foto ({photos.length})</h2>
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((photo) => (
              <li key={photo}>
                <a href={`/api/attachments/${photo}`} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private route, no optimizer needed */}
                  <img src={`/api/attachments/${photo}`} alt="Foto kunjungan" loading="lazy" className="aspect-square w-full rounded-sm object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-3">
        <Link href={`/tempat/${p.id}/ubah`} className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-semibold">
          Ubah tempat
        </Link>
        <DeleteButton
          action={deletePlaceAction}
          id={p.id}
          label="Hapus tempat"
          confirmText="Hapus tempat ini? Kunjungan dan reviewnya ikut disembunyikan. Transaksi tidak berubah."
        />
      </div>
      <Link href="/tempat" className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Kembali ke daftar
      </Link>
    </>
  );
}
