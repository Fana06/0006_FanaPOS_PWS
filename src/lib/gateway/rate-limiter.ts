export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __fanaposRateLimitStore?: Map<string, BucketEntry>;
};

const defaultStore =
  globalForRateLimit.__fanaposRateLimitStore ?? new Map<string, BucketEntry>();

if (!globalForRateLimit.__fanaposRateLimitStore) {
  globalForRateLimit.__fanaposRateLimitStore = defaultStore;
}

export function resetRateLimitStore(store: Map<string, BucketEntry> = defaultStore): void {
  store.clear();
}

export function checkRateLimit(
  key: string,
  {
    windowMs = 60_000,
    maxRequests = 60,
    now = Date.now(),
    store = defaultStore,
  }: {
    windowMs?: number;
    maxRequests?: number;
    now?: number;
    store?: Map<string, BucketEntry>;
  } = {}
): RateLimitResult {
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - 1),
      resetAt,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, maxRequests - existing.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed: existing.count <= maxRequests,
    limit: maxRequests,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds,
  };
}
