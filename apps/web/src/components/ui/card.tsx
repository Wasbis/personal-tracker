import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Tone = "plain" | "soft" | "peach" | "yellow" | "lilac" | "mint" | "sky";
const TONES: Record<Tone, string> = {
  plain: "border border-border bg-surface",
  soft: "bg-surface-2",
  peach: "bg-card-peach",
  yellow: "bg-card-yellow",
  lilac: "bg-card-lilac",
  mint: "bg-card-mint",
  sky: "bg-card-sky",
};

/** Basic card. Decorative pastel tones are optional and never carry money meaning (docs/04 section 3). */
export function Card({ tone = "plain", floating = false, className = "", children }: { tone?: Tone; floating?: boolean; className?: string; children: ReactNode }) {
  return <div className={`rounded-lg p-4 ${TONES[tone]} ${floating ? "shadow-float" : ""} ${className}`}>{children}</div>;
}

/** Rounded square tile that holds an icon (category grid, quick actions). */
export function Tile({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden className={`flex size-14 items-center justify-center rounded-md bg-surface-2 text-primary ${className}`}>
      {children}
    </span>
  );
}

export type QuickAction = { href: string; label: string; icon: LucideIcon };

/** Floating row of up to 4 quick actions that overlaps the bottom of the hero. */
export function QuickActions({ items }: { items: QuickAction[] }) {
  return (
    <nav aria-label="Aksi cepat" className="relative z-10 -mt-14 mb-6 grid grid-cols-4 rounded-lg bg-surface p-2 shadow-float">
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-transform duration-150 active:scale-95"
        >
          <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Icon size={22} strokeWidth={1.8} />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** KPI card with a badge icon and soft decorative circles. Always carries light text, so it uses fixed purples. */
export function StatCard({ tone = "deep", label, value, icon: Icon }: { tone?: "deep" | "brand"; label: string; value: string; icon: LucideIcon }) {
  return (
    <div className={`relative min-h-32 overflow-hidden rounded-lg p-5 text-hero-ink ${tone === "deep" ? "bg-primary-deep" : "bg-brand"}`}>
      <span aria-hidden className="absolute -right-10 top-4 size-40 rounded-full bg-hero-ink/15" />
      <span aria-hidden className="absolute -left-6 -top-10 size-24 rounded-full border border-hero-ink/30" />
      <span aria-hidden className={`relative flex size-7 items-center justify-center rounded-full bg-hero-ink ${tone === "deep" ? "text-primary-deep" : "text-brand"}`}>
        <Icon size={14} strokeWidth={2.6} />
      </span>
      <p className="relative mt-6 text-sm text-hero-ink-muted">{label}</p>
      <p className="relative text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export type LinkRowItem = { href: string; label: string; hint?: string; icon: LucideIcon };

/** Card with a list of navigation rows (icon, label, optional hint, chevron). Each row is a 56px tap target. */
export function LinkRows({ items, label }: { items: LinkRowItem[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {items.map(({ href, label: text, hint, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-surface-2">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <Icon size={20} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{text}</span>
                {hint ? <span className="block truncate text-xs text-ink-muted">{hint}</span> : null}
              </span>
              <ChevronRight aria-hidden size={20} strokeWidth={1.8} className="shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
