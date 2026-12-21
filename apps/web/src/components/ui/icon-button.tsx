import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "plain" | "glass";

const BASE =
  "inline-flex size-12 shrink-0 items-center justify-center rounded-md border transition-transform duration-150 active:scale-95";
const VARIANTS: Record<Variant, string> = {
  plain: "border-border bg-surface text-ink",
  // On the hero gradient (always dark purple).
  glass: "border-hero-ink/30 bg-hero-ink/5 text-hero-ink",
};

type Common = { label: string; variant?: Variant; children: ReactNode; className?: string };

/** 48px icon button (docs/04). `label` is the accessible name since the content is only an icon. */
export function IconButton({ label, variant = "plain", children, className = "", ...rest }: Common & Omit<ComponentProps<"button">, "children" | "className">) {
  return (
    <button type="button" aria-label={label} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function IconLink({ label, variant = "plain", children, className = "", ...rest }: Common & Omit<ComponentProps<typeof Link>, "children" | "className">) {
  return (
    <Link aria-label={label} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest}>
      {children}
    </Link>
  );
}
