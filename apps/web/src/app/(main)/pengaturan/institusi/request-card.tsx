"use client";

import { useActionState } from "react";
import { FormError, inputClass } from "@/components/ui/form";
import { INSTITUTION_KIND_LABELS } from "@/lib/ledger/labels";
import { approveRequestAction, rejectRequestAction, type FormState } from "./actions";

const initial: FormState = {};

export function RequestCard({ id, name, kind, note, requestedBy }: { id: string; name: string; kind: string | null; note: string | null; requestedBy: string }) {
  const [approveState, approve, approving] = useActionState(approveRequestAction, initial);
  const [rejectState, reject, rejecting] = useActionState(rejectRequestAction, initial);
  const busy = approving || rejecting;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div>
        <p className="font-semibold">{name}</p>
        <p className="text-xs text-ink-muted">
          Diminta oleh {requestedBy}
          {note ? ` · ${note}` : ""}
        </p>
      </div>
      <form action={approve} className="flex flex-col gap-2">
        <input type="hidden" name="requestId" value={id} />
        <input name="name" defaultValue={name} required minLength={2} maxLength={60} aria-label="Nama resmi" className={inputClass} />
        <select name="kind" defaultValue={kind ?? "bank_digital"} aria-label="Jenis" className={inputClass}>
          {Object.entries(INSTITUTION_KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input name="adminNote" maxLength={300} placeholder="Catatan (opsional)" aria-label="Catatan" className={inputClass} />
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-primary font-semibold text-primary-ink disabled:opacity-60">
          {approving ? "Menyimpan..." : "Setujui dan tambahkan"}
        </button>
        <FormError message={approveState.error} />
      </form>
      <form action={reject} className="flex flex-col gap-2">
        <input type="hidden" name="requestId" value={id} />
        <input name="adminNote" maxLength={300} placeholder="Alasan menolak (opsional)" aria-label="Alasan menolak" className={inputClass} />
        <button type="submit" disabled={busy} className="h-12 rounded-full border border-border bg-surface-2 font-medium disabled:opacity-60">
          {rejecting ? "Menolak..." : "Tolak"}
        </button>
        <FormError message={rejectState.error} />
      </form>
    </li>
  );
}
