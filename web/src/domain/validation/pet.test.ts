import { describe, expect, it } from "vitest";
import { petActionSchema } from "./pet";

describe("petActionSchema", () => {
  it("accepts one-time adoption with a name and allowed species", () => {
    for (const species of ["DOG", "CAT"] as const) {
      expect(
        petActionSchema.safeParse({ action: "adopt", name: "ماهور", species })
          .success,
      ).toBe(true);
    }
  });

  it("rejects adoption with an unknown species or missing name", () => {
    expect(
      petActionSchema.safeParse({
        action: "adopt",
        name: "ماهور",
        species: "DRAGON",
      }).success,
    ).toBe(false);
    expect(
      petActionSchema.safeParse({
        action: "adopt",
        name: "ماهور",
        species: "CRAB",
      }).success,
    ).toBe(false);
    expect(
      petActionSchema.safeParse({ action: "adopt", species: "CAT" }).success,
    ).toBe(false);
  });

  it("accepts bubble and optional keepsake actions", () => {
    expect(petActionSchema.safeParse({ action: "bubble" }).success).toBe(true);
    for (const key of ["bookmark", "scarf", "lamp", null] as const) {
      expect(
        petActionSchema.safeParse({ action: "accessory", key }).success,
      ).toBe(true);
    }
  });

  it("rejects retired care/species actions and unknown keepsakes", () => {
    for (const action of ["pet", "feed", "play", "species", "evolve"]) {
      expect(petActionSchema.safeParse({ action }).success).toBe(false);
    }
    expect(
      petActionSchema.safeParse({ action: "accessory", key: "crown" }).success,
    ).toBe(false);
    expect(
      petActionSchema.safeParse({ action: "species", species: "CAT" }).success,
    ).toBe(false);
  });
});
