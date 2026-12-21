"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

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
        <span aria-hidden className="text-ink-muted">
          ▾
        </span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih bank atau dompet"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-2xl border border-border bg-bg pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center gap-2 p-4 pb-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari bank atau dompet"
                aria-label="Cari bank atau dompet"
                className={`${inputClass} min-w-0 flex-1`}
              />
              <button type="button" onClick={() => setOpen(false)} className="h-12 shrink-0 rounded-full border border-border px-4 text-sm font-medium">
                Tutup
              </button>
            </div>

            <div className="overflow-y-auto px-2 pb-4">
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
                  <h4 className="sticky top-0 bg-bg px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{g.label}</h4>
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
        </div>
      ) : null}
    </>
  );
}
