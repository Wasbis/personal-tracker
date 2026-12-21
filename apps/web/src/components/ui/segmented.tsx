"use client";

/**
 * Segmented control with a sliding pill (docs/04, from the reference range tabs). Radio semantics, 48px targets.
 * Pass `name` to submit the value with a form.
 */
export function Segmented({
  label,
  options,
  value,
  onChange,
  name,
}: {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  name?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative grid rounded-md border border-border bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-sm bg-primary transition-transform duration-300 ease-soft"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative z-10 h-12 min-w-12 truncate rounded-sm px-3 text-sm transition-colors duration-300 ${
              active ? "font-bold text-primary-ink" : "font-medium text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
