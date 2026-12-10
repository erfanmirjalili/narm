import { describe, expect, it } from "vitest";
import { PET_EVENTS, PET_SPECIES, PET_STAGES } from "./pet";
import { PET_REACTION_CODES, PET_REACTION_SEED } from "./pet-reactions";

describe("PET_REACTION_SEED", () => {
  it("covers every species, stage and event with two variants", () => {
    expect(PET_REACTION_SEED).toHaveLength(
      PET_SPECIES.length * PET_STAGES.length * PET_EVENTS.length * 2,
    );

    for (const species of PET_SPECIES) {
      for (const stage of PET_STAGES) {
        for (const event of PET_EVENTS) {
          const rows = PET_REACTION_SEED.filter(
            (row) =>
              row.species === species &&
              row.stage === stage &&
              row.event === event,
          );
          expect(rows).toHaveLength(2);
        }
      }
    }
  });

  it("uses unique, stable codes that the seed owns", () => {
    const codes = PET_REACTION_SEED.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(PET_REACTION_CODES).size).toBe(PET_REACTION_CODES.length);
    expect([...PET_REACTION_CODES].sort()).toEqual([...codes].sort());
  });

  it("only contains short, non-empty Persian text and positive weights", () => {
    for (const row of PET_REACTION_SEED) {
      expect(row.text.trim().length).toBeGreaterThan(0);
      expect(row.text.length).toBeLessThanOrEqual(80);
      expect(row.weight).toBeGreaterThan(0);
    }
  });
});
