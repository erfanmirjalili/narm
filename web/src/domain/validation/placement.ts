import { z } from "zod";

const idField = z.string().trim().min(1).max(64);

export const placementActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({
    action: z.literal("answer"),
    questionId: idField,
    optionId: idField,
  }),
  z.object({
    action: z.literal("skip"),
    questionId: idField,
  }),
  z.object({ action: z.literal("complete") }),
  z.object({ action: z.literal("restart") }),
]);

export type PlacementAction = z.infer<typeof placementActionSchema>;
