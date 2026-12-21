// Pure review score math (docs/02 R12). No database, safe to import from client components.

/**
 * weighted_score = SUM(score x weight) / SUM(weight), two decimals. Null when nothing was rated.
 * Weights have at most two decimals, so the arithmetic is done on hundredths and stays exact until the final division.
 */
export function weightedScore(scores: Array<{ score: number; weight: number }>): number | null {
  if (scores.length === 0) return null;
  let numerator = 0;
  let denominator = 0;
  for (const s of scores) {
    const w = Math.round(s.weight * 100);
    numerator += s.score * w;
    denominator += w;
  }
  if (denominator <= 0) return null;
  return Math.round((numerator * 100) / denominator) / 100;
}
