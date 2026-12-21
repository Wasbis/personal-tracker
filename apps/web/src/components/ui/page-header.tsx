import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { IconLink } from "./icon-button";

/** Plain page title on the page background. */
export function PageHeader({ title, subtitle, backHref, action }: { title: string; subtitle?: string; backHref?: string; action?: ReactNode }) {
  return (
    <header className="flex items-start gap-3 pb-4 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      {backHref ? (
        <IconLink href={backHref} label="Kembali">
          <ChevronLeft aria-hidden size={24} strokeWidth={1.8} />
        </IconLink>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle ? <p className="text-ink-muted">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

/**
 * Purple gradient hero with a centred title (docs/04 section 9a). Full bleed inside the page container.
 * Put the balance or any hero content in `children`. Follow it with <HeroSheet> so the content sits on a white sheet.
 */
export function HeroHeader({
  title,
  backHref,
  action,
  children,
}: {
  title: string;
  backHref?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative -mx-4 bg-hero px-6 pb-24 pt-[calc(env(safe-area-inset-top)+1rem)] text-hero-ink">
      <div className="grid h-12 grid-cols-[3rem_1fr_3rem] items-center">
        {backHref ? (
          <IconLink href={backHref} label="Kembali" variant="glass">
            <ChevronLeft aria-hidden size={24} strokeWidth={1.8} />
          </IconLink>
        ) : (
          <span />
        )}
        <h1 className="truncate text-center text-lg font-semibold">{title}</h1>
        <div className="flex justify-end">{action}</div>
      </div>
      {children ? <div className="mt-6 flex flex-col items-center text-center">{children}</div> : null}
    </header>
  );
}

/** White sheet with a rounded top that overlaps the hero. Everything after the hero goes inside. */
export function HeroSheet({ children }: { children: ReactNode }) {
  return <div className="relative -mx-4 -mt-8 rounded-t-xl bg-bg px-4 pt-6">{children}</div>;
}

/** Empty state pattern (docs/04 section 7). */
export function EmptyState({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-2 rounded-lg border border-border bg-surface px-6 py-12 text-center">
      {icon ? (
        <span aria-hidden className="mb-1 flex size-14 items-center justify-center rounded-md bg-primary-soft text-primary">
          {icon}
        </span>
      ) : null}
      <p className="text-lg font-semibold">{title}</p>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </section>
  );
}

/** Error state with an optional retry action (docs/04 section 7). */
export function ErrorState({ message = "Terjadi kesalahan. Data kamu masih aman.", action }: { message?: string; action?: ReactNode }) {
  return (
    <section role="alert" className="flex flex-col items-center gap-3 rounded-lg border border-error/40 bg-error/10 px-6 py-10 text-center">
      <p className="font-semibold text-error">{message}</p>
      {action}
    </section>
  );
}
