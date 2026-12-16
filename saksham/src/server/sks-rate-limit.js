const buckets = new Map();
const MAX_TRACKED_KEYS = 5000;

function pruneExpiredBuckets(now, windowMs) {
  if (buckets.size < MAX_TRACKED_KEYS) {
    return;
  }
  for (const [key, entry] of buckets.entries()) {
    if (now - entry.windowStart >= windowMs) {
      buckets.delete(key);
    }
  }
  if (buckets.size >= MAX_TRACKED_KEYS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) {
      buckets.delete(oldestKey);
    }
  }
}

export function checkRateLimit(identifier, { windowMs = 60_000, maxRequests = 30 } = {}) {
  const now = Date.now();
  pruneExpiredBuckets(now, windowMs);

  const key = identifier || "unknown";
  const current = buckets.get(key);

  if (!current || now - current.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return {
      allowed: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - 1),
      resetAfterSec: Math.ceil(windowMs / 1000)
    };
  }

  current.count += 1;
  const resetAfterSec = Math.max(1, Math.ceil((current.windowStart + windowMs - now) / 1000));

  if (current.count > maxRequests) {
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetAfterSec
    };
  }

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - current.count),
    resetAfterSec
  };
}

export function resetRateLimits() {
  buckets.clear();
}