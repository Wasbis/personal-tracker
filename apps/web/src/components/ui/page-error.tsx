"use client";

import { buttonPrimaryClass } from "./form";
import { ErrorState } from "./page-header";

/** Body of an error.tsx boundary: a friendly message and a retry button (docs/04 section 7). */
export function PageError({ title, reset }: { title: string; reset: () => void }) {
  return (
    <div className="pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <ErrorState
        message={`${title}. Periksa koneksi, lalu coba lagi.`}
        action={
          <button type="button" onClick={reset} className={`${buttonPrimaryClass} px-8`}>
            Coba lagi
          </button>
        }
      />
    </div>
  );
}
