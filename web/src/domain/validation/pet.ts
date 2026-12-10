import { z } from "zod";
import { PET_SPECIES } from "@/domain/pet";

/**
 * Body accepted by `POST /api/pet` (S4-D). Only the known actions exist;
 * species must be one of the fixed options. No free-form text is accepted.
 */
export const petActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pet") }),
  z.object({ action: z.literal("feed") }),
  z.object({ action: z.literal("play") }),
  z.object({ action: z.literal("bubble") }),
  z.object({
    action: z.literal("species"),
    species: z.enum(PET_SPECIES),
  }),
]);

export type PetAction = z.infer<typeof petActionSchema>;
