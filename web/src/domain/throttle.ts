/**
 * In-memory login throttle.
 *
 * Enough for a single-instance course deployment and for tests. In a
 * multi-instance production setup this belongs in Redis; that limitation is
 * documented in the README (and out of scope for this course).
 */

import { enforceEntryCap } from "./expiring-store";

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export type ThrottleEntry = {
  count: number;
  resetAt: number;
};

export type ThrottleStore = Map<string, ThrottleEntry>;

export function createThrottleStore(): ThrottleStore {
  return new Map();
}

export function checkThrottle(
  store: ThrottleStore,
  key: string,
  now: number = Date.now(),
): { blocked: boolean; retryAfterMs: number } {
  const entry = store.get(key);
  if (!entry) return { blocked: false, retryAfterMs: 0 };

  if (now >= entry.resetAt) {
    store.delete(key);
    return { blocked: false, retryAfterMs: 0 };
  }

  return {
    blocked: entry.count >= LOGIN_MAX_ATTEMPTS,
    retryAfterMs: entry.resetAt - now,
  };
}

export function recordFailure(
  store: ThrottleStore,
  key: string,
  now: number = Date.now(),
): void {
  enforceEntryCap(store, now);

  const entry = store.get(key);

  if (!entry || now >= entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return;
  }

  store.set(key, { count: entry.count + 1, resetAt: entry.resetAt });
}

export function clearThrottle(store: ThrottleStore, key: string): void {
  store.delete(key);
}
