import { z } from "zod";

const idField = z.string().trim().min(1).max(64);

export const submitPetMistakeSchema = z.object({
  mistakeId: idField,
  optionId: idField,
});

export type SubmitPetMistakePayload = z.infer<typeof submitPetMistakeSchema>;
