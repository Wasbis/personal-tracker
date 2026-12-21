// Money is always an integer number of Rupiah. Never float. See AGENTS.md and docs/02-DATA-MODEL.md.

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Live formatting for a money text field: digits get dot thousands as the user types ("30000000" becomes
 * "30.000.000"). Text with letters ("87rb", "1,5jt") is left alone so parseRupiah can read the shorthand.
 */
export function formatMoneyInput(raw: string): string {
  const text = raw.replace(/rp\.?/gi, "");
  if (/[a-z]/i.test(text)) return text;
  // A comma followed by at most 2 digits is a decimal being typed ("1,5" on the way to "1,5jt"), so keep it.
  // Dots are never kept: we add them ourselves as thousands separators.
  if (/^\d[\d.]*,\d{0,2}$/.test(text)) return text;
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits === "" ? "" : group(Number(digits.slice(0, 15)));
}

/** Full format: "Rp 87.500", negative "-Rp 87.500". */
export function formatRupiah(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError("amount must be a safe integer");
  return `${amount < 0 ? "-" : ""}Rp ${group(Math.abs(amount))}`;
}

/** Compact format for cards and chart axes: "Rp 87 rb", "Rp 1,5 jt", "Rp 2 M". */
export function formatRupiahCompact(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new RangeError("amount must be a safe integer");
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  const tenths = (unit: number) => {
    const t = Math.round(abs / (unit / 10));
    return `${Math.floor(t / 10)}${t % 10 ? "," + (t % 10) : ""}`;
  };
  if (abs >= 1_000_000_000) return `${sign}Rp ${tenths(1_000_000_000)} M`;
  if (abs >= 999_500) return `${sign}Rp ${tenths(1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  return `${sign}Rp ${abs}`;
}

const SUFFIX: Record<string, number> = { rb: 1_000, ribu: 1_000, k: 1_000, jt: 1_000_000, juta: 1_000_000 };

/**
 * Parse Indonesian money text into integer Rupiah, or null if unparseable.
 * Accepts "Rp 87.500", "87,500", "87.500,00", "87rb", "1,5jt". Non-negative only (caller handles sign).
 * Uses integer arithmetic only.
 */
export function parseRupiah(input: string): number | null {
  const s = input.toLowerCase().replace(/rp\.?/g, "").replace(/\s+/g, "");
  if (!s) return null;

  const suffix = s.match(/^(\d+(?:[.,]\d+)?)(rb|ribu|k|jt|juta)$/);
  if (suffix) {
    const [intPart, frac = ""] = suffix[1].split(/[.,]/);
    const mult = SUFFIX[suffix[2]];
    const scaled = (Number(intPart) * mult) + (frac ? (Number(frac) * mult) / 10 ** frac.length : 0);
    return Number.isInteger(scaled) ? scaled : null;
  }
  if (/^\d+$/.test(s)) return Number(s);
  let m = s.match(/^(\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/);
  if (m) return Number(m[1].replace(/\./g, ""));
  m = s.match(/^(\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/);
  if (m) return Number(m[1].replace(/,/g, ""));
  return null;
}

/**
 * Split `total` across `weights` so parts sum exactly to total.
 * Rounding remainder goes to the largest weight (docs/02 rule R4).
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new RangeError("weights must sum to > 0");
  const parts = weights.map((w) => Math.floor((total * w) / sum));
  const remainder = total - parts.reduce((a, b) => a + b, 0);
  parts[weights.indexOf(Math.max(...weights))] += remainder;
  return parts;
}
