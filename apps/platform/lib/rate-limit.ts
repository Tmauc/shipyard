interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Cleanup every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.resetAt < now) store.delete(key);
  }
}, 5 * 60 * 1000);

export function rateLimit(opts: {
  key: string;
  limit: number;
  windowMs: number;
}): { success: boolean; remaining: number } {
  const now = Date.now();
  const entry = store.get(opts.key);

  if (!entry || entry.resetAt < now) {
    store.set(opts.key, { count: 1, resetAt: now + opts.windowMs });
    return { success: true, remaining: opts.limit - 1 };
  }

  if (entry.count >= opts.limit) {
    return { success: false, remaining: 0 };
  }

  entry.count++;
  return { success: true, remaining: opts.limit - entry.count };
}
