import "server-only";

const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS_LIMIT = 3;

function readInteger(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Timeout for a single provider attempt.
 *
 * Each feature keeps its own default (tutor 8s, feedback 6s). A real
 * OpenAI-compatible provider, especially a shared free-tier endpoint, can be
 * slower than the mock; `LLM_TIMEOUT_MS` overrides both within a safe range so
 * a bad value cannot hang a request indefinitely.
 */
export function getLlmTimeoutMs(defaultMs: number): number {
  const parsed = readInteger(process.env.LLM_TIMEOUT_MS);
  if (parsed === null) return defaultMs;

  return Math.min(Math.max(parsed, MIN_TIMEOUT_MS), MAX_TIMEOUT_MS);
}

/**
 * Total provider attempts including the first try.
 *
 * The default keeps the existing one retry. Free/shared endpoints are often
 * rate-limited or slow, so `LLM_MAX_ATTEMPTS=1` avoids doubling the wait when
 * the first attempt is going to time out anyway.
 */
export function getLlmMaxAttempts(defaultAttempts = 2): number {
  const parsed = readInteger(process.env.LLM_MAX_ATTEMPTS);
  if (parsed === null) return Math.min(Math.max(defaultAttempts, 1), MAX_ATTEMPTS_LIMIT);

  return Math.min(Math.max(parsed, 1), MAX_ATTEMPTS_LIMIT);
}
