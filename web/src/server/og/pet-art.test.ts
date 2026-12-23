import { describe, expect, it } from "vitest";
import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";
import type { PetCharacterPose } from "@/components/pet-character";
import { petCharacterImageDataUri } from "@/server/og/pet-art";

const SPECIES: PetSpecies[] = ["DOG", "CAT", "CRAB"];
const STAGES: PetStage[] = ["BABY", "SMALL", "TEEN", "ADULT"];
const POSES: PetCharacterPose[] = [
  "idle",
  "happy",
  "talk",
  "celebrate",
  "sleeping",
];

function decodeSvg(dataUri: string): string {
  const prefix = "data:image/svg+xml;base64,";
  expect(dataUri.startsWith(prefix)).toBe(true);
  return Buffer.from(dataUri.slice(prefix.length), "base64").toString("utf8");
}

describe("petCharacterImageDataUri", () => {
  it("serializes the same character into a standalone, explicitly sized SVG", () => {
    const svg = decodeSvg(
      petCharacterImageDataUri({
        species: "CAT",
        stage: "SMALL",
        pose: "happy",
        width: 60,
        height: 70,
      }),
    );

    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="60"');
    expect(svg).toContain('height="70"');
    expect(svg).toContain('viewBox="0 0 240 280"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain(`aria-label="${PET_SPECIES_META.CAT.label}"`);
    expect(svg).toContain(`data-pet-character="CAT"`);
    expect(svg).toContain('data-pet-stage="SMALL"');
    expect(svg).toContain('data-pet-pose="happy"');
    expect(svg).toContain(
      `<title>${PET_SPECIES_META.CAT.label} — ${PET_STAGE_META.SMALL.label}</title>`,
    );
    // React components are resolved to intrinsic SVG children; no function
    // source or React-only attribute names leak into the rasterizer input.
    expect(svg).not.toMatch(/\b(strokeWidth|strokeLinecap|strokeLinejoin|strokeOpacity|fontSize|fontWeight|stopColor)=/);
    expect(svg).not.toContain("className");
    expect(svg).not.toContain("undefined");
    expect(svg).not.toContain("[object Object]");
    expect(svg).not.toContain("NaN");
  });

  it("renders every species, growth stage and pose without failing", () => {
    for (const species of SPECIES) {
      for (const stage of STAGES) {
        for (const pose of POSES) {
          const svg = decodeSvg(
            petCharacterImageDataUri({
              species,
              stage,
              pose,
              width: 48,
              height: 56,
            }),
          );
          expect(svg.startsWith("<svg ")).toBe(true);
          expect(svg.endsWith("</svg>")).toBe(true);
          expect(svg).toContain(`data-pet-character="${species}"`);
          expect(svg).toContain(`data-pet-stage="${stage}"`);
          expect(svg).toContain(`data-pet-pose="${pose}"`);
        }
      }
    }
  });
});
