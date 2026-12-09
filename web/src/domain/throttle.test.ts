import { describe, expect, it } from "vitest";
import {
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
  checkThrottle,
  clearThrottle,
  createThrottleStore,
  recordFailure,
} from "./throttle";

describe("login throttle", () => {
  it("allows the first attempts", () => {
    const store = createThrottleStore();
    expect(checkThrottle(store, "a@b.c").blocked).toBe(false);
    recordFailure(store, "a@b.c");
    expect(checkThrottle(store, "a@b.c").blocked).toBe(false);
  });

  it("blocks after the maximum number of failures", () => {
    const store = createThrottleStore();
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i += 1) {
      recordFailure(store, "a@b.c", 1_000);
    }
    const result = checkThrottle(store, "a@b.c", 1_001);
    expect(result.blocked).toBe(true);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it("unblocks after the window expires", () => {
    const store = createThrottleStore();
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i += 1) {
      recordFailure(store, "a@b.c", 1_000);
    }
    expect(checkThrottle(store, "a@b.c", 1_000 + LOGIN_WINDOW_MS + 1).blocked).toBe(false);
  });

  it("clears failures after a successful login", () => {
    const store = createThrottleStore();
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i += 1) {
      recordFailure(store, "a@b.c", 1_000);
    }
    clearThrottle(store, "a@b.c");
    expect(checkThrottle(store, "a@b.c", 1_001).blocked).toBe(false);
  });

  it("tracks different keys independently", () => {
    const store = createThrottleStore();
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i += 1) {
      recordFailure(store, "a@b.c", 1_000);
    }
    expect(checkThrottle(store, "other@b.c", 1_001).blocked).toBe(false);
  });
});
