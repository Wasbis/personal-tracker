"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { SCORE_LABELS } from "@/lib/places/labels";
import { weightedScore } from "@/lib/places/score";
import { saveReviewAction } from "../../../actions";

export type ParameterOption = { id: string; name: string; weight: number };

function ScorePicker({ param, value, onChange }: { param: ParameterOption; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm">
        {param.name} <span className="text-xs text-ink-muted">(bobot {String(param.weight).replace(".", ",")})</span>
      </legend>
      <input type="hidden" name={`score_${param.id}`} value={value ?? ""} />
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => {
          const selected = value === n;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={selected}
              aria-label={`${param.name} ${n}, ${SCORE_LABELS[n]}`}
              onClick={() => onChange(selected ? null : n)}
              className={`flex h-12 min-w-12 flex-1 items-center justify-center gap-1 rounded-full border text-base ${
                selected ? "border-primary bg-primary font-semibold text-primary-ink" : "border-border bg-surface"
              }`}
            >
              {selected ? <span aria-hidden>✓</span> : null}
              {n}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ReviewForm({
  visitId,
  placeId,
  reviewer,
  parameters,
  initial,
}: {
  visitId: string;
  placeId: string;
  reviewer: "abid" | "x";
  parameters: ParameterOption[];
  initial: { scores: Record<string, number>; pros: string; cons: string; suitableFor: string };
}) {
  const [state, formAction, pending] = useActionState(saveReviewAction, {});
  const [scores, setScores] = useState<Record<string, number | null>>(initial.scores);

  const total = weightedScore(
    parameters.flatMap((p) => (scores[p.id] ? [{ score: scores[p.id] as number, weight: p.weight }] : [])),
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="visitId" value={visitId} />
      <input type="hidden" name="placeId" value={placeId} />
      <input type="hidden" name="reviewer" value={reviewer} />

      <p role="status" className="rounded-lg bg-card-mint p-4 text-ink">
        Skor total <strong className="text-2xl">{total === null ? "-" : total.toFixed(2).replace(".", ",")}</strong>
        <span className="block text-xs">Dihitung dari bobot tiap parameter. Parameter yang kosong tidak dihitung.</span>
      </p>

      {parameters.map((p) => (
        <ScorePicker key={p.id} param={p} value={scores[p.id] ?? null} onChange={(v) => setScores((cur) => ({ ...cur, [p.id]: v }))} />
      ))}

      <Field label="Yang bagus">
        <textarea name="pros" maxLength={300} rows={2} defaultValue={initial.pros} className={`${inputClass} h-auto py-3`} />
      </Field>
      <Field label="Yang kurang">
        <textarea name="cons" maxLength={300} rows={2} defaultValue={initial.cons} className={`${inputClass} h-auto py-3`} />
      </Field>
      <Field label="Cocok buat" hint="Pisahkan dengan koma, misalnya: kerja, date, keluarga.">
        <input name="suitableFor" defaultValue={initial.suitableFor} className={inputClass} autoComplete="off" />
      </Field>

      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Simpan review
      </SubmitButton>
    </form>
  );
}
