/**
 * Fixed-window rate limiter used by the attempt endpoint.
 *
 * Like the login throttle this lives in process memory: good enough for one
 * instance and for the course demo, documented as a Redis candidate later.
 */

import { enforceEntryCap } from "./expiring-store";

export type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export type RateLimitStore = Map<string, RateLimitEntry>;

export type RateLimitOptions = {
  /** Maximum accepted requests per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

export function createRateLimitStore(): RateLimitStore {
  return new Map();
}

export function consumeRateLimit(
  store: RateLimitStore,
  key: string,
  options: RateLimitOptions,
  now: number = Date.now(),
): RateLimitResult {
  enforceEntryCap(store, now);

  const entry = store.get(key);

  if (!entry || now >= entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + options.windowMs });
    return { allowed: true, remaining: options.limit - 1, retryAfterMs: 0 };
  }

  if (entry.count >= options.limit) {
    return { allowed: false, remaining: 0, retryAfterMs: entry.resetAt - now };
  }

  entry.count += 1;
  store.set(key, entry);
  return {
    allowed: true,
    remaining: options.limit - entry.count,
    retryAfterMs: 0,
  };
}
