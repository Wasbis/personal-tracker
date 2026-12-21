import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listInstitutionRequests } from "@/lib/institutions";
import { INSTITUTION_KIND_LABELS } from "@/lib/ledger/labels";
import { RequestCard } from "./request-card";

export const metadata: Metadata = { title: "Permintaan bank dan dompet" };

const STATUS_LABELS: Record<string, string> = { approved: "Disetujui", rejected: "Ditolak" };

export default async function Page() {
  const me = await getCurrentUser();
  if (!me || me.role !== "owner") notFound();
  const requests = await listInstitutionRequests(getDb() as unknown as Db, me.id);
  const pending = requests.filter((r) => r.status === "pending");
  const done = requests.filter((r) => r.status !== "pending");

  return (
    <>
      <PageHeader backHref="/pengaturan" title="Permintaan bank dan dompet" subtitle="Yang diajukan pengguna dan belum ada di daftar" />
      {pending.length === 0 ? (
        <EmptyState title="Tidak ada permintaan baru" hint="Permintaan dari pengguna muncul di sini." />
      ) : (
        <ul className="flex flex-col gap-3">
          {pending.map((r) => (
            <RequestCard key={r.id} id={r.id} name={r.name} kind={r.kind} note={r.note} requestedBy={r.requestedBy} />
          ))}
        </ul>
      )}
      {done.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-2 font-semibold">Sudah diproses</h2>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {done.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate">
                  {r.name}
                  {r.kind ? ` · ${INSTITUTION_KIND_LABELS[r.kind] ?? r.kind}` : ""}
                </span>
                <span className="shrink-0 text-ink-muted">{STATUS_LABELS[r.status] ?? r.status}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Link href="/pengaturan" className="mt-4 flex min-h-12 items-center justify-center py-3 text-center text-sm text-ink-muted">
        Kembali
      </Link>
    </>
  );
}
