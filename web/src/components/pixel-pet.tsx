import { PetCharacter } from "@/components/pet-character";
import { PET_SPECIES_META, type PetSpecies, type PetStage } from "@/domain/pet";

/**
 * Backwards-compatible name for the companion illustration used in compact
 * chrome (navigation rail, dashboard card). It now renders the same anime
 * character as the pet room, optionally at the current growth stage.
 */
export type PixelPetPose = "idle" | "happy" | "sleeping";

export function PixelPet({
  species,
  pose = "idle",
  stage = "BABY",
  className = "",
  label,
}: {
  species: PetSpecies;
  pose?: PixelPetPose;
  stage?: PetStage;
  className?: string;
  label?: string;
}) {
  return (
    <PetCharacter
      species={species}
      stage={stage}
      pose={pose}
      label={label ?? PET_SPECIES_META[species].label}
      className={className}
    />
  );
}
