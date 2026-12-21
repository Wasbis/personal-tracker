"use client";

import { type ComponentProps, useLayoutEffect, useRef, useState } from "react";
import { formatMoneyInput } from "@/lib/money";
import { inputClass } from "./form";

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "inputMode"> & {
  value?: string;
  onValueChange?: (value: string) => void;
};

// Where the caret should sit after reformatting: right after the same number of digits as before.
function caretAfter(formatted: string, digitsBefore: number): number {
  if (digitsBefore === 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]) && ++seen === digitsBefore) return i + 1;
  }
  return formatted.length;
}

/** Text field for Rupiah amounts. Shows dot thousands while typing ("30.000.000"), submits the shown text. */
export function MoneyInput({ value, onValueChange, className, defaultValue, ...rest }: Props) {
  const [inner, setInner] = useState(defaultValue === undefined ? "" : formatMoneyInput(String(defaultValue)));
  const shown = value ?? inner;
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (caret.current !== null && ref.current && document.activeElement === ref.current) {
      ref.current.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  }, [shown]);

  return (
    <input
      {...rest}
      ref={ref}
      value={shown}
      inputMode="numeric"
      autoComplete="off"
      placeholder={rest.placeholder ?? "0"}
      className={className ?? inputClass}
      onChange={(e) => {
        const raw = e.target.value;
        const next = formatMoneyInput(raw);
        if (!/[a-z]/i.test(next)) {
          const digitsBefore = raw.slice(0, e.target.selectionStart ?? raw.length).replace(/\D/g, "").length;
          caret.current = caretAfter(next, digitsBefore);
        }
        setInner(next);
        onValueChange?.(next);
      }}
    />
  );
}
