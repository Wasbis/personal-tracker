import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { listAccounts } from "@/lib/ledger/accounts";
import { jakartaDate } from "@/lib/ledger/dates";
import { PARTY_LABELS } from "@/lib/ledger/labels";
import { getQuickDefaults } from "@/lib/ledger/quick";
import { listCategories } from "@/lib/ledger/transactions";
import { listPlaces } from "@/lib/places/places";
import { VisitForm } from "./visit-form";
import { buttonPrimaryClass } from "@/components/ui/form";

export const metadata: Metadata = { title: "Catat kunjungan" };

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

export default async function Page({ searchParams }: { searchParams: Promise<{ tempat?: string }> }) {
  const requested = z.uuid().safeParse((await searchParams).tempat);
  const db = getDb() as unknown as Db;
  const now = new Date();
  const [places, accounts, categories, defaults] = await Promise.all([
    listPlaces(db, { sort: "name" }),
    listAccounts(db),
    listCategories(db, "expense"),
    getQuickDefaults(db, now),
  ]);

  if (places.length === 0) {
    return (
      <>
        <PageHeader backHref="/tempat" title="Catat kunjungan" />
        <EmptyState title="Belum ada tempat" hint="Tambah tempat dulu, lalu catat kunjungannya." />
        <Link href="/tempat/baru" className={`${buttonPrimaryClass} mt-4`}>
          Tambah tempat
        </Link>
      </>
    );
  }

  const options = accounts
    .filter((a) => a.ownerPartyCode !== null)
    .map((a) => ({
      id: a.id,
      label: a.ownerPartyCode === "abid" ? a.name : `${a.name} (${PARTY_LABELS[a.ownerPartyCode ?? "pool"]})`,
      ownerCode: a.ownerPartyCode ?? "abid",
    }));
  const selected = requested.success && places.some((p) => p.id === requested.data) ? requested.data : "";

  return (
    <>
      <PageHeader backHref="/tempat" title="Catat kunjungan" subtitle="Kapan, bareng siapa, dan berapa biayanya" />
      <VisitForm
        places={places.map((p) => ({ id: p.id, name: p.name }))}
        selectedPlaceId={selected}
        accounts={options}
        categories={categories}
        defaultAccountId={defaults.lastAccountId ?? options.find((o) => o.ownerCode === "abid")?.id ?? options[0]?.id ?? ""}
        defaultCategoryId={categories.find((c) => c.name === "Nongkrong")?.id ?? ""}
        today={jakartaDate(now)}
        now={timeFormat.format(now)}
      />
      <Link href={selected ? `/tempat/${selected}` : "/tempat"} className="mt-4 block py-3 text-center text-sm text-ink-muted">
        Batal
      </Link>
    </>
  );
}
