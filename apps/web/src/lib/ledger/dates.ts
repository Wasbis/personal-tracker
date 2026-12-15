// Date helpers for Asia/Jakarta (fixed UTC+7, no DST). Times are stored UTC, shown in Jakarta (docs/02 rule H1).

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Calendar date "YYYY-MM-DD" in Asia/Jakarta for the given instant. */
export function jakartaDate(now: Date): string {
  return new Date(now.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Turn a date input ("YYYY-MM-DD", Jakarta calendar day) into an instant.
 * Today keeps the current time of day, any past day becomes 12:00 Jakarta.
 * Returns null for malformed dates and for days after today.
 */
export function occurredAtFromDate(date: string, now: Date): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const today = jakartaDate(now);
  if (date === today) return now;
  if (date > today) return null;
  const at = new Date(`${date}T12:00:00+07:00`);
  return Number.isNaN(at.getTime()) || jakartaDate(at) !== date ? null : at;
}
