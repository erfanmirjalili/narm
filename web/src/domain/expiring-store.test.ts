import { describe, expect, it } from "vitest";
import { enforceEntryCap } from "./expiring-store";

describe("enforceEntryCap", () => {
  it("does nothing below the cap", () => {
    const store = new Map([["a", { resetAt: 10 }]]);
    enforceEntryCap(store, 0, 5);
    expect(store.size).toBe(1);
  });

  it("drops an expired entry before evicting a live one", () => {
    const store = new Map([
      ["expired", { resetAt: 1 }],
      ["live-1", { resetAt: 100 }],
      ["live-2", { resetAt: 100 }],
    ]);

    enforceEntryCap(store, 2, 3);

    expect(store.has("expired")).toBe(false);
    expect(store.has("live-1")).toBe(true);
    expect(store.has("live-2")).toBe(true);
  });

  it("evicts the oldest key when every probed entry is live", () => {
    const store = new Map([
      ["first", { resetAt: 100 }],
      ["second", { resetAt: 100 }],
      ["third", { resetAt: 100 }],
    ]);

    enforceEntryCap(store, 50, 3);

    expect(store.has("first")).toBe(false);
    expect(store.size).toBe(2);
  });

  it("keeps a store bounded when keys keep arriving", () => {
    const store = new Map<string, { resetAt: number }>();
    for (let index = 0; index < 120; index += 1) {
      enforceEntryCap(store, 0, 50);
      store.set(`key-${index}`, { resetAt: 1_000 });
    }

    expect(store.size).toBe(50);
    expect(store.has("key-119")).toBe(true);
  });
});
