/**
 * Bounded-memory helpers for the in-process throttle/rate-limit stores.
 *
 * Without a cap these maps grow forever: every distinct email, IP or user id
 * adds an entry that is only removed when the same key is visited again after
 * its window. An attacker can therefore turn a handful of unauthenticated
 * endpoints into a slow memory leak. This helper keeps the maps small by
 * dropping an expired entry, or the oldest one (insertion order), as soon as a
 * hard cap is reached, which still leaves room for thousands of live windows.
 */

/** Soft upper bound for one process-wide store. */
export const DEFAULT_STORE_MAX_ENTRIES = 10_000;
const PROBE_LIMIT = 32;

export type ExpiringEntry = { resetAt: number };

export function enforceEntryCap<T extends ExpiringEntry>(
  store: Map<string, T>,
  now: number,
  maxEntries: number = DEFAULT_STORE_MAX_ENTRIES,
): void {
  if (store.size < maxEntries) return;

  // Prefer an already-expired entry. Only a small window is probed so a flood
  // of new keys stays O(1) instead of scanning the whole map on every request.
  let probed = 0;
  for (const [key, entry] of store) {
    if (now >= entry.resetAt) {
      store.delete(key);
      return;
    }
    probed += 1;
    if (probed >= PROBE_LIMIT) break;
  }

  // Everything probed is still live: evict the oldest inserted key.
  const oldest = store.keys().next().value;
  if (oldest !== undefined) store.delete(oldest);
}
