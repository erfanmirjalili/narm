import { describe, expect, it } from "vitest";
import { consumeRateLimit, createRateLimitStore } from "./rate-limit";

const options = { limit: 3, windowMs: 60_000 };

describe("consumeRateLimit", () => {
  it("allows requests up to the limit", () => {
    const store = createRateLimitStore();
    for (let index = 0; index < 3; index += 1) {
      expect(consumeRateLimit(store, "u1", options, 1_000).allowed).toBe(true);
    }
    expect(consumeRateLimit(store, "u1", options, 1_000).allowed).toBe(false);
  });

  it("reports the remaining budget", () => {
    const store = createRateLimitStore();
    expect(consumeRateLimit(store, "u1", options, 1_000).remaining).toBe(2);
    expect(consumeRateLimit(store, "u1", options, 1_000).remaining).toBe(1);
    expect(consumeRateLimit(store, "u1", options, 1_000).remaining).toBe(0);
  });

  it("resets after the window", () => {
    const store = createRateLimitStore();
    for (let index = 0; index < 3; index += 1) {
      consumeRateLimit(store, "u1", options, 1_000);
    }
    expect(consumeRateLimit(store, "u1", options, 61_001).allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const store = createRateLimitStore();
    for (let index = 0; index < 3; index += 1) {
      consumeRateLimit(store, "u1", options, 1_000);
    }
    expect(consumeRateLimit(store, "u2", options, 1_000).allowed).toBe(true);
  });

  it("returns a positive retry delay when blocked", () => {
    const store = createRateLimitStore();
    for (let index = 0; index < 3; index += 1) {
      consumeRateLimit(store, "u1", options, 1_000);
    }
    const blocked = consumeRateLimit(store, "u1", options, 1_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(60_000);
  });
});
