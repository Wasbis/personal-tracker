export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3 pt-6">
      <div className="h-9 w-40 animate-pulse rounded-sm bg-surface-2" />
      <div className="h-12 animate-pulse rounded-full bg-surface-2" />
      <div className="h-40 animate-pulse rounded-lg bg-surface" />
      <span className="sr-only">Memuat...</span>
    </div>
  );
}
