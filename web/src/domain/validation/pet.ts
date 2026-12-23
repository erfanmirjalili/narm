import { z } from "zod";
import { COMPANION_ACCESSORY_KEYS, PET_NAME_MAX } from "@/domain/companion";
import { PET_SPECIES } from "@/domain/pet";

const accessoryKeys = COMPANION_ACCESSORY_KEYS as [
  (typeof COMPANION_ACCESSORY_KEYS)[number],
  ...(typeof COMPANION_ACCESSORY_KEYS)[number][],
];

/**
 * Body accepted by `POST /api/pet`. A companion is adopted once with a name
 * and species; afterwards only a speech bubble or an optional keepsake can be
 * changed. No free-form replacement species or care actions exist.
 */
export const petActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("adopt"),
    name: z.string().min(1).max(PET_NAME_MAX * 2),
    species: z.enum(PET_SPECIES),
  }),
  z.object({ action: z.literal("bubble") }),
  z.object({
    action: z.literal("accessory"),
    key: z.enum(accessoryKeys).nullable(),
  }),
]);

export type PetAction = z.infer<typeof petActionSchema>;
