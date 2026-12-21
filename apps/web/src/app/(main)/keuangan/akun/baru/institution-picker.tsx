"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { InstitutionLogo } from "@/components/ui/institution-logo";
import { inputClass } from "@/components/ui/form";
import type { InstitutionOption } from "@/lib/institutions";
import { institutionCategoryOf } from "@/lib/ledger/constants";
import { INSTITUTION_CATEGORY_LABELS, INSTITUTION_KIND_LABELS } from "@/lib/ledger/labels";

/** Bottom sheet picker with logos and search. Submits the chosen id as `name`. Native selects cannot show logos. */
export function InstitutionPicker({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: InstitutionOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = options.find((o) => o.id === value);

  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.name.toLowerCase().includes(q) || o.code.includes(q)) : options;
  const groups = Object.entries(INSTITUTION_KIND_LABELS)
    .map(([kind, label]) => ({ kind, label, category: institutionCategoryOf(kind), items: shown.filter((o) => o.kind === kind) }))
    .filter((g) => g.items.length > 0);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <input type="hidden" name={name} value={chosen ? chosen.id : ""} />
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`${inputClass} flex min-h-14 w-full items-center gap-3 text-left`}
      >
        {chosen ? <InstitutionLogo name={chosen.name} logoPath={chosen.logoPath} size={40} /> : null}
        <span className={`min-w-0 flex-1 truncate ${chosen ? "" : "text-ink-muted"}`}>{chosen ? chosen.name : "Pilih bank atau dompet"}</span>
        <ChevronDown aria-hidden size={20} strokeWidth={1.8} className="shrink-0 text-ink-muted" />
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title="Pilih bank atau dompet">
        <div className="-mx-2 flex flex-col">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari bank atau dompet"
            aria-label="Cari bank atau dompet"
            className={`${inputClass} mx-2 mb-2`}
          />
          <div className="max-h-[60dvh] overflow-y-auto">
            <button
              type="button"
              onClick={() => pick("")}
              className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-left text-ink-muted active:bg-surface-2"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-dashed border-border" aria-hidden>
                ∅
              </span>
              Tidak dipilih
            </button>

            {groups.map((g, i) => (
              <section key={g.kind} aria-label={g.label}>
                {i === 0 || groups[i - 1].category !== g.category ? (
                  <h3 className="mt-3 border-b border-border px-3 pb-1 pt-2 text-sm font-bold">{INSTITUTION_CATEGORY_LABELS[g.category]}</h3>
                ) : null}
                <h4 className="sticky top-0 bg-surface px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{g.label}</h4>
                <ul>
                  {g.items.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => pick(o.id)}
                        aria-pressed={o.id === value}
                        className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-left active:bg-surface-2"
                      >
                        <InstitutionLogo name={o.name} logoPath={o.logoPath} size={40} />
                        <span className="min-w-0 flex-1 truncate">{o.name}</span>
                        {o.id === value ? <span aria-hidden>✓</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {groups.length === 0 ? <p className="px-3 py-6 text-center text-sm text-ink-muted">Tidak ada yang cocok dengan {`"${query}"`}.</p> : null}

            <Link href="/keuangan/akun/baru/ajukan" className="mt-2 flex min-h-12 items-center justify-center text-sm text-primary underline">
              Belum ada di daftar? Ajukan untuk ditambahkan
            </Link>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
