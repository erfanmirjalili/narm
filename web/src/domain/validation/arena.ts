import { z } from "zod";

/**
 * Anonymous Arena play report. The server re-validates the scenario and code
 * through the deterministic engine before writing anything.
 */
export const recordArenaPlaySchema = z.object({
  scenarioSlug: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1).max(16),
});

/** Auto-save payload for a completed learner Arena scenario. */
export const saveArenaAttemptSchema = recordArenaPlaySchema;
