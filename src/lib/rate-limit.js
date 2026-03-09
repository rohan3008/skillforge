/**
 * In-memory sliding window rate limiter.
 * For production, swap to Redis-backed (e.g., @upstash/ratelimit).
 */

const windows = new Map();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of windows) {
    const filtered = timestamps.filter((t) => now - t < 3600_000);
    if (filtered.length === 0) windows.delete(key);
    else windows.set(key, filtered);
  }
}, 300_000).unref();

/**
 * Check rate limit for a given key.
 * @param {string} key - Unique identifier (e.g., userId + endpoint)
 * @param {number} limit - Max requests per window
 * @param {number} windowMs - Window size in milliseconds
 * @returns {{ allowed: boolean, remaining: number, resetMs: number }}
 */
export function checkRateLimit(key, limit, windowMs) {
  const now = Date.now();
  const timestamps = windows.get(key) || [];
  const windowStart = now - windowMs;

  // Filter to only timestamps within the window
  const recent = timestamps.filter((t) => t > windowStart);

  if (recent.length >= limit) {
    const oldestInWindow = recent[0];
    const resetMs = oldestInWindow + windowMs - now;
    return { allowed: false, remaining: 0, resetMs };
  }

  recent.push(now);
  windows.set(key, recent);

  return { allowed: true, remaining: limit - recent.length, resetMs: windowMs };
}

// Pre-configured rate limits
export const RATE_LIMITS = {
  // Expensive AI operations
  analysis: { limit: 5, windowMs: 3600_000 },       // 5/hour
  similarity: { limit: 20, windowMs: 3600_000 },     // 20/hour
  adapt: { limit: 10, windowMs: 3600_000 },          // 10/hour

  // Upload operations
  upload: { limit: 10, windowMs: 3600_000 },          // 10/hour

  // Standard CRUD
  mutation: { limit: 60, windowMs: 60_000 },          // 60/min
  read: { limit: 120, windowMs: 60_000 },             // 120/min
};
