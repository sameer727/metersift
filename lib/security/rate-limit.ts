/**
 * In-memory sliding-window rate limiter.
 *
 * Works per server instance only (a deliberate simplicity trade-off; there is
 * no shared rate-limit table). On a multi-instance serverless deployment each
 * instance keeps its own counters, so limits are approximate. The LLM spend cap
 * does NOT rely on this limiter: it uses the shared database ledger in
 * supabase/migrations/0001_init.sql and fails closed without it. Documented in
 * docs/AUDIT_REPORT.md and ARCHITECTURE.md.
 */
export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix epoch milliseconds when the oldest hit in the window expires. */
  resetAtMs: number;
}

const MAX_TRACKED_KEYS = 2048;
const SWEEP_WINDOW_MS = 10 * 60 * 1000;

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  /** Number of keys currently held in memory (for tests and diagnostics). */
  get trackedKeys(): number {
    return this.hits.size;
  }

  /** Drops idle keys, then evicts the oldest entries if a burst of unique IPs still exceeds the cap. */
  private prune(current: number): void {
    if (this.hits.size < MAX_TRACKED_KEYS) return;
    const cutoff = current - SWEEP_WINDOW_MS;
    for (const [key, timestamps] of this.hits) {
      const newest = timestamps[timestamps.length - 1] ?? 0;
      if (newest <= cutoff) this.hits.delete(key);
    }
    while (this.hits.size >= MAX_TRACKED_KEYS) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }

  check(key: string, limit: number, windowMs: number): RateLimitDecision {
    const current = this.now();
    this.prune(current);
    const windowStart = current - windowMs;
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((timestamp) => timestamp > windowStart);

    if (recent.length >= limit) {
      const oldest = recent[0] ?? current;
      this.hits.set(key, recent);
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAtMs: oldest + windowMs,
      };
    }

    recent.push(current);
    this.hits.set(key, recent);
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - recent.length),
      resetAtMs: (recent[0] ?? current) + windowMs,
    };
  }

  reset(): void {
    this.hits.clear();
  }
}

export const RATE_LIMITS = {
  intake: { limit: 10, windowMs: 10 * 60 * 1000 },
  audits: { limit: 30, windowMs: 60 * 1000 },
  leads: { limit: 5, windowMs: 10 * 60 * 1000 },
  feedback: { limit: 5, windowMs: 10 * 60 * 1000 },
  events: { limit: 60, windowMs: 60 * 1000 },
  share: { limit: 30, windowMs: 60 * 1000 },
  reads: { limit: 120, windowMs: 60 * 1000 },
} as const;

export type RateLimitBucket = keyof typeof RATE_LIMITS;

/** Shared limiter for this server instance (tests can construct their own). */
export const defaultRateLimiter = new RateLimiter();

export function getClientIp(request: Request): string {
  // Prefer the single-value header set by the hosting proxy (Vercel sets
  // x-real-ip) before the client-appendable x-forwarded-for list.
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

export function checkRateLimit(
  request: Request,
  bucket: RateLimitBucket,
  limiter: RateLimiter = defaultRateLimiter,
): RateLimitDecision {
  const config = RATE_LIMITS[bucket];
  return limiter.check(`${bucket}:${getClientIp(request)}`, config.limit, config.windowMs);
}
