export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="flex flex-col gap-1 pb-4 pt-6">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle ? <p className="text-ink-muted">{subtitle}</p> : null}
    </header>
  );
}

/** Empty state pattern (docs/04 section 7). */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <section className="flex flex-col items-center gap-2 rounded-lg border border-border bg-surface px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
    </section>
  );
}
