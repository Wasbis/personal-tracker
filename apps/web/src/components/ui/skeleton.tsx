/** Loading placeholder (docs/04 section 7: skeleton, not a full screen spinner). Decorative, so hidden from screen readers. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse-soft rounded-md bg-surface-2 ${className}`} />;
}

export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div role="status" aria-label="Memuat" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-12 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Loading shell for a list page: title, one wide card, then rows. Used by the loading.tsx files. */
export function PageLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-14 rounded-md" />
      <Skeleton className="h-32 rounded-lg" />
      <SkeletonRows count={4} />
      <span className="sr-only">Memuat...</span>
    </div>
  );
}
