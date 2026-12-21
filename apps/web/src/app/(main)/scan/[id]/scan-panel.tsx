"use client";

import { AlertTriangle, Info } from "lucide-react";
import { discardScanAction } from "../actions";

export type ScanIssueView = { code: string; severity: "error" | "warn" | "info"; message: string };
export type DuplicateView = { id: string; level: "definite" | "likely" | "possible"; reason: string; merchant: string; amount: string; when: string };

/** Everything the form needs to behave as a confirmation screen. Plain data, so it crosses the server boundary. */
export type ScanContext = {
  jobId: string;
  imageUrl: string | null;
  failureMessage: string | null;
  flags: Record<string, "check" | "required">;
  issues: ScanIssueView[];
  offerIgnoreItems: boolean;
  itemCount: number;
  duplicates: DuplicateView[];
  accountSuggested: boolean;
};

const REASONS: Record<string, string> = {
  same_image: "Gambar yang sama sudah pernah disimpan.",
  same_reference: "Nomor referensi dan total sama dengan transaksi ini.",
  same_amount_time_merchant: "Total, waktu, dan nama tempat mirip dengan transaksi ini.",
  similar_image: "Gambarnya mirip dengan scan yang sudah disimpan.",
};

/** Shown above the form: the picture, why a field needs a look, and duplicate warnings. Nothing here saves anything. */
export function ScanPanel({ scan, force, onForce }: { scan: ScanContext; force: boolean; onForce: (v: boolean) => void }) {
  const definite = scan.duplicates.filter((d) => d.level === "definite");
  const others = scan.duplicates.filter((d) => d.level !== "definite");

  return (
    <div className="flex flex-col gap-3">
      {scan.imageUrl ? (
        <details className="rounded-lg border border-border bg-surface">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">Lihat gambar asli</summary>
          {/* eslint-disable-next-line @next/next/no-img-element -- private, authenticated image route */}
          <img src={scan.imageUrl} alt="Gambar yang dibaca" className="max-h-96 w-full rounded-b-lg object-contain" />
        </details>
      ) : null}

      {scan.failureMessage ? (
        <p role="status" className="flex gap-2 rounded-md border border-warn/50 bg-warn/10 px-4 py-3 text-sm">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden /> {scan.failureMessage}
        </p>
      ) : null}

      {definite.map((d) => (
        <div key={d.id} role="alert" className="flex flex-col gap-2 rounded-md border border-error/50 bg-error/10 px-4 py-3 text-sm">
          <p className="flex gap-2 font-semibold text-error">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden /> Sudah pernah disimpan
          </p>
          <p>
            {d.merchant}, {d.amount}, {d.when}. {REASONS[d.reason]}
          </p>
          <div className="flex gap-2">
            <button type="submit" formAction={discardScanAction} formNoValidate className="min-h-12 flex-1 rounded-full border border-border bg-surface px-4 font-semibold">
              Buang scan ini
            </button>
            <button
              type="button"
              aria-pressed={force}
              onClick={() => onForce(!force)}
              className={`min-h-12 flex-1 rounded-full border px-4 font-semibold ${force ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface"}`}
            >
              {force ? "Tetap simpan (dipilih)" : "Tetap simpan"}
            </button>
          </div>
        </div>
      ))}

      {others.map((d) => (
        <p key={d.id} className="flex gap-2 rounded-md border border-warn/50 bg-warn/10 px-4 py-3 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            {d.level === "likely" ? "Mungkin duplikat: " : "Mirip: "}
            {d.merchant}, {d.amount}, {d.when}. {REASONS[d.reason]}
          </span>
        </p>
      ))}

      {scan.issues.map((i) => (
        <p
          key={`${i.code}-${i.message}`}
          role={i.severity === "error" ? "alert" : "status"}
          className={`rounded-md border px-4 py-3 text-sm ${i.severity === "error" ? "border-error/50 bg-error/10" : "border-warn/50 bg-warn/10"}`}
        >
          {i.message}
        </p>
      ))}
    </div>
  );
}

/** Small label under a field that the reader was unsure about (V7). */
export function FlagHint({ flag }: { flag: "check" | "required" | undefined }) {
  if (!flag) return null;
  return (
    <span className="flex items-center gap-1 text-xs font-semibold text-warn">
      <AlertTriangle size={12} aria-hidden /> {flag === "required" ? "Wajib dicek: bacaan tidak terbaca atau sangat ragu" : "Periksa: bacaan kurang yakin"}
    </span>
  );
}

export const flagRing = (flag: "check" | "required" | undefined) => (flag ? "ring-2 ring-warn" : "");
