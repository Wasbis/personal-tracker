// In-memory login throttle: max failures per key within a window. Single-process app, so memory is enough.
export type RateLimiter = {
  /** Is another attempt allowed right now? */
  check(key: string): { allowed: boolean; retryAfterMs: number };
  recordFailure(key: string): void;
  reset(key: string): void;
};

export function createRateLimiter(opts: { max?: number; windowMs?: number; now?: () => number } = {}): RateLimiter {
  const max = opts.max ?? 5;
  const windowMs = opts.windowMs ?? 15 * 60 * 1000;
  const now = opts.now ?? Date.now;
  const failures = new Map<string, number[]>();

  const recent = (key: string) => {
    const cutoff = now() - windowMs;
    const list = (failures.get(key) ?? []).filter((t) => t > cutoff);
    if (list.length) failures.set(key, list);
    else failures.delete(key);
    return list;
  };

  return {
    check(key) {
      const list = recent(key);
      if (list.length < max) return { allowed: true, retryAfterMs: 0 };
      return { allowed: false, retryAfterMs: list[0] + windowMs - now() };
    },
    recordFailure(key) {
      const list = recent(key);
      list.push(now());
      failures.set(key, list);
    },
    reset(key) {
      failures.delete(key);
    },
  };
}

const globalForLimiter = globalThis as unknown as { __loginLimiter?: RateLimiter };

/** Shared limiter instance (survives dev hot reloads). */
export const loginLimiter: RateLimiter = (globalForLimiter.__loginLimiter ??= createRateLimiter());
