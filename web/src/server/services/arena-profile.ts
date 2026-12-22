import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getArenaScenario } from "@/domain/arena/catalog";
import { decodeArenaResult } from "@/domain/arena/engine";
import {
  summarizeSavedArena,
  type SavedArenaProfileView,
} from "@/domain/arena/decision-profile";

export class ArenaProfileError extends Error {
  constructor(
    readonly code: "invalid",
    message: string,
  ) {
    super(message);
    this.name = "ArenaProfileError";
  }
}

export type SaveArenaResultOutcome = {
  saved: true;
  duplicate: boolean;
  scenarioSlug: string;
  code: string;
  score: number;
  profileKey: string;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Opt-in save of one Arena result into the learner's account. The scenario and
 * code are decoded by the deterministic engine before writing; nothing is ever
 * saved unless this function is called explicitly.
 */
export async function saveArenaResult(
  userId: string,
  scenarioSlug: string,
  code: string,
): Promise<SaveArenaResultOutcome> {
  const scenario = getArenaScenario(scenarioSlug);
  const evaluation = scenario ? decodeArenaResult(scenario, code) : null;
  if (!scenario || !evaluation) {
    throw new ArenaProfileError("invalid", "سناریو یا کد نتیجهٔ آرنا معتبر نیست.");
  }

  const outcome = {
    saved: true as const,
    scenarioSlug: scenario.slug,
    code: evaluation.code,
    score: evaluation.score,
    profileKey: evaluation.profile.key,
  };

  const existing = await prisma.savedArenaResult.findUnique({
    where: { userId_code: { userId, code: evaluation.code } },
    select: { id: true },
  });
  if (existing) return { ...outcome, duplicate: true };

  try {
    await prisma.savedArenaResult.create({
      data: {
        userId,
        scenarioSlug: scenario.slug,
        code: evaluation.code,
        score: evaluation.score,
        profileKey: evaluation.profile.key,
      },
      select: { id: true },
    });
    return { ...outcome, duplicate: false };
  } catch (error) {
    if (isUniqueViolation(error)) return { ...outcome, duplicate: true };
    throw error;
  }
}

export async function isArenaResultSaved(
  userId: string,
  code: string,
): Promise<boolean> {
  const row = await prisma.savedArenaResult.findUnique({
    where: { userId_code: { userId, code } },
    select: { id: true },
  });
  return row !== null;
}

export async function getSavedArenaProfile(
  userId: string,
): Promise<SavedArenaProfileView | null> {
  const rows = await prisma.savedArenaResult.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 1000,
    select: { scenarioSlug: true, code: true, createdAt: true },
  });

  return summarizeSavedArena(
    rows.map((row) => ({
      scenarioSlug: row.scenarioSlug,
      code: row.code,
      savedAt: row.createdAt,
    })),
  );
}
