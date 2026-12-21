"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { formatRupiah } from "@/lib/money";

/**
 * Rupiah amount that counts up once on mount (docs/04 section 10). The final value is what server render and
 * screen readers see; the animation only touches an aria-hidden copy and is skipped for reduced motion.
 */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const shown = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = shown.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const counter = { v: 0 };
        const tween = gsap.to(counter, {
          v: value,
          duration: 0.9,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = formatRupiah(Math.round(counter.v));
          },
          onComplete: () => {
            el.textContent = formatRupiah(value);
          },
        });
        return () => {
          tween.kill();
          el.textContent = formatRupiah(value);
        };
      });
      return () => mm.revert();
    },
    { dependencies: [value] },
  );

  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">{formatRupiah(value)}</span>
      <span aria-hidden ref={shown}>
        {formatRupiah(value)}
      </span>
    </span>
  );
}
