import { describe, expect, it } from "vitest";
import { petActionSchema } from "./pet";

describe("petActionSchema", () => {
  it("accepts the three fixed interaction actions", () => {
    for (const action of ["pet", "feed", "bubble"] as const) {
      expect(petActionSchema.safeParse({ action }).success).toBe(true);
    }
  });

  it("accepts a species from the allow-list", () => {
    expect(
      petActionSchema.safeParse({ action: "species", species: "CAT" }).success,
    ).toBe(true);
  });

  it("rejects an unknown species or action", () => {
    expect(
      petActionSchema.safeParse({ action: "species", species: "DRAGON" }).success,
    ).toBe(false);
    expect(petActionSchema.safeParse({ action: "evolve" }).success).toBe(false);
  });

  it("rejects a species change without a species", () => {
    expect(petActionSchema.safeParse({ action: "species" }).success).toBe(false);
  });
});
