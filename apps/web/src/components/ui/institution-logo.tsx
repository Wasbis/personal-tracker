import Image from "next/image";

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** Logo on a white tile so dark logos stay readable in the dark theme. Falls back to initials when no logo file is linked. */
export function InstitutionLogo({ name, logoPath, size = 40 }: { name: string; logoPath: string | null; size?: number }) {
  if (logoPath) {
    return (
      <span className="flex shrink-0 items-center justify-center rounded-lg bg-white p-1" style={{ width: size, height: size }}>
        <Image src={logoPath} alt="" width={size - 8} height={size - 8} unoptimized className="object-contain" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-lg bg-surface-2 text-xs font-bold text-ink-muted"
      style={{ width: size, height: size }}
    >
      {initials(name)}
    </span>
  );
}
