import "server-only";
import type { TokenUsage } from "@/domain/ai/quota";

/**
 * Shared provider invocation for metered AI features (S4-A).
 *
 * It keeps the timeout + bounded retry behaviour of S3, but also returns token
 * usage and latency so the caller can write one `AiUsageLog` row. A provider
 * that can report usage implements the optional `respondWithUsage`; the mock
 * does not, so mock traffic never reaches the usage ledger.
 */

export type MeteredResponse = {
  output: unknown;
  usage?: TokenUsage | null;
};

export type ProviderInvocation =
  | {
      ok: true;
      output: unknown;
      usage: TokenUsage | null;
      attempts: number;
      latencyMs: number;
    }
  | {
      ok: false;
      error: unknown;
      usage: null;
      attempts: number;
      latencyMs: number;
    };

export type InvokeProviderInput = {
  /** Fallback path for providers that cannot report token usage. */
  call: (signal: AbortSignal) => Promise<unknown>;
  /** Preferred path; when present, `call` is ignored. */
  meteredCall?: (signal: AbortSignal) => Promise<MeteredResponse>;
  timeoutMs: number;
  /** Total attempts including the first. */
  maxAttempts?: number;
  now?: () => number;
};

export async function invokeProvider(
  input: InvokeProviderInput,
): Promise<ProviderInvocation> {
  const now = input.now ?? Date.now;
  const startedAt = now();
  const maxAttempts = Math.max(1, input.maxAttempts ?? 2);
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const attemptPromise: Promise<MeteredResponse> = input.meteredCall
        ? input.meteredCall(controller.signal)
        : input.call(controller.signal).then((output) => ({
            output,
            usage: null,
          }));

      const result = await Promise.race([
        attemptPromise,
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            "abort",
            () => reject(new Error("ai provider timed out")),
            { once: true },
          );
        }),
      ]);

      return {
        ok: true,
        output: result.output,
        usage: result.usage ?? null,
        attempts: attempt,
        latencyMs: Math.max(0, now() - startedAt),
      };
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    error:
      lastError instanceof Error ? lastError : new Error("ai provider failed"),
    usage: null,
    attempts: maxAttempts,
    latencyMs: Math.max(0, now() - startedAt),
  };
}
