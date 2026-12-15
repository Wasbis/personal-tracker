"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form";
import { formatRupiah } from "@/lib/money";
import { deleteTemplateAction, runTemplateAction, type FormState } from "../actions";

export type TemplateView = { id: string; name: string; totalAmount: number; accountName: string };

const initial: FormState = {};

function TemplateButton({ t }: { t: TemplateView }) {
  const [state, formAction, pending] = useActionState(runTemplateAction, initial);
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="templateId" value={t.id} />
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 text-left disabled:opacity-60"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{t.name}</span>
          <span className="block truncate text-xs text-ink-muted">{t.accountName}</span>
        </span>
        <span className="shrink-0 font-semibold">{pending ? "Menyimpan..." : formatRupiah(t.totalAmount)}</span>
      </button>
      <FormError message={state.error} />
    </form>
  );
}

function RemoveButton({ t }: { t: TemplateView }) {
  const [state, formAction, pending] = useActionState(deleteTemplateAction, initial);
  return (
    <form action={formAction} className="flex items-center justify-between gap-3 px-4 py-2">
      <input type="hidden" name="templateId" value={t.id} />
      <span className="min-w-0 truncate text-sm">{t.name}</span>
      <button type="submit" disabled={pending} className="h-12 shrink-0 rounded-full border border-border px-4 text-sm disabled:opacity-60">
        Hapus
      </button>
      {state.error ? <FormError message={state.error} /> : null}
    </form>
  );
}

export function TemplateList({ templates }: { templates: TemplateView[] }) {
  return (
    <section aria-label="Template" className="mb-6">
        <h2 className="mb-2 font-semibold">Template</h2>
        <p className="mb-2 text-xs text-ink-muted">Satu ketuk langsung tersimpan sebagai pengeluaran hari ini.</p>
        <div className="flex flex-col gap-2">
          {templates.map((t) => (
            <TemplateButton key={t.id} t={t} />
          ))}
        </div>
    </section>
  );
}

export function TemplateManage({ templates }: { templates: TemplateView[] }) {
  return (
    <details className="mt-6 rounded-lg border border-border bg-surface">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">Kelola template</summary>
      <div className="flex flex-col divide-y divide-border border-t border-border">
        {templates.map((t) => (
          <RemoveButton key={t.id} t={t} />
        ))}
      </div>
    </details>
  );
}
