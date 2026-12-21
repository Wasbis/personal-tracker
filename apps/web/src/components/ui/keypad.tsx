"use client";

import { Delete } from "lucide-react";
import { formatRupiah } from "@/lib/money";
import { isBlocked, KEYPAD_KEYS, type KeypadKey } from "@/lib/keypad";

/** Big amount readout. `shake` changes to replay the error shake (for example when the amount is too high). */
export function AmountDisplay({ amount, shake = 0, tone = "ink" }: { amount: number; shake?: number; tone?: "ink" | "error" }) {
  return (
    <div key={`s${shake}`} className={shake > 0 ? "animate-shake" : ""}>
      <p key={amount} aria-live="polite" className={`animate-pop text-center text-5xl font-medium tabular-nums tracking-tight ${tone === "error" ? "text-error" : "text-ink"}`}>
        {formatRupiah(amount)}
      </p>
    </div>
  );
}

/** 3x4 keypad (docs/04 section 4). The caller owns the digit string and uses applyKey from lib/keypad. */
export function Keypad({ digits, onKey }: { digits: string; onKey: (key: KeypadKey) => void }) {
  return (
    <div role="group" aria-label="Keypad nominal" className="grid grid-cols-3">
      {KEYPAD_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          aria-disabled={isBlocked(digits, k) || undefined}
          aria-label={k === "del" ? "Hapus angka terakhir" : k}
          className="group relative flex h-16 items-center justify-center text-2xl text-ink"
        >
          <span aria-hidden className="absolute size-14 scale-0 rounded-full bg-primary/15 group-active:scale-100" />
          <span className="relative">{k === "del" ? <Delete aria-hidden size={26} strokeWidth={1.6} /> : k}</span>
        </button>
      ))}
    </div>
  );
}
