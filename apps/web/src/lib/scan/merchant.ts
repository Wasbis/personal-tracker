// Merchant name matching (docs/06 section 3). normalizeMerchant strips payment prefixes, legal forms, punctuation and branch;
// the similarity is a token set ratio so word order and extra words matter little.

const PAY_PREFIX = /^(qris|payment to|pembayaran ke|bayar ke|merchant)\s+/;
const LEGAL_PREFIX = /^(pt|cv|tbk|ud|resto|restoran)\s+(?=\S)/;
const BRANCH = /\s+(-|@|cabang|branch)\s+.*$/;

/** "QRIS KOPI TUJUH - Sudirman" becomes "kopi tujuh". */
export function normalizeMerchant(raw: string): string {
  let s = raw.normalize("NFKC").toLowerCase().trim();
  s = s.replace(PAY_PREFIX, "").replace(BRANCH, "").replace(LEGAL_PREFIX, "");
  return s.replace(/[^\p{L}\p{N}_\s]/gu, " ").replace(/\s+/g, " ").trim();
}

/** Same measure as Python's difflib SequenceMatcher.ratio(): 2 * matching characters / total characters. */
export function sequenceRatio(a: string, b: string): number {
  if (a.length + b.length === 0) return 1;
  return (2 * matching(a, 0, a.length, b, 0, b.length)) / (a.length + b.length);
}

function matching(a: string, alo: number, ahi: number, b: string, blo: number, bhi: number): number {
  // Longest common block, earliest in a then in b, then recurse on both sides (Ratcliff and Obershelp).
  let bestI = alo;
  let bestJ = blo;
  let bestSize = 0;
  let prev = new Map<number, number>();
  for (let i = alo; i < ahi; i++) {
    const cur = new Map<number, number>();
    for (let j = blo; j < bhi; j++) {
      if (a[i] !== b[j]) continue;
      const k = (prev.get(j - 1) ?? 0) + 1;
      cur.set(j, k);
      if (k > bestSize) {
        bestI = i - k + 1;
        bestJ = j - k + 1;
        bestSize = k;
      }
    }
    prev = cur;
  }
  if (bestSize === 0) return 0;
  return (
    bestSize +
    matching(a, alo, bestI, b, blo, bestJ) +
    matching(a, bestI + bestSize, ahi, b, bestJ + bestSize, bhi)
  );
}

/** 0 to 1. Compares the words both names share against the words only one has, so "kopi tujuh" and "tujuh kopi cabang" score high. */
export function tokenSetRatio(a: string, b: string): number {
  const ta = new Set(a.split(" ").filter(Boolean));
  const tb = new Set(b.split(" ").filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return ta.size === tb.size ? 1 : 0;
  const common = [...ta].filter((t) => tb.has(t)).sort();
  const onlyA = [...ta].filter((t) => !tb.has(t)).sort();
  const onlyB = [...tb].filter((t) => !ta.has(t)).sort();
  const c = common.join(" ");
  const s1 = [c, ...onlyA].join(" ").trim();
  const s2 = [c, ...onlyB].join(" ").trim();
  if (common.length === 0) return sequenceRatio(s1, s2);
  return Math.max(sequenceRatio(c, s1), sequenceRatio(c, s2), sequenceRatio(s1, s2));
}

export const MERCHANT_SIMILARITY = 0.8; // docs/06 section 4, level "likely"

export function sameMerchant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const na = normalizeMerchant(a);
  const nb = normalizeMerchant(b);
  return na !== "" && nb !== "" && (na === nb || tokenSetRatio(na, nb) >= MERCHANT_SIMILARITY);
}
