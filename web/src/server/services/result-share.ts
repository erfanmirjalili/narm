import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getPetBond } from "@/server/services/pet";
import {
  createShareTokenFromBytes,
  firstNameFor,
  isShareActive,
  isShareToken,
  SHARE_TOKEN_BYTES,
  shareExpiryFrom,
} from "@/domain/share/result-share";
import type { PetSpecies, PetStage } from "@/domain/pet";

/**
 * Opt-in public quiz result. Nothing is stored or public until the learner
 * presses the share button. The snapshot (streak, level, pet stage) is read
 * from the existing user/pet facts; nothing here writes XP, streaks or quiz
 * scores. A link expires after `SHARE_TTL_DAYS` and can be revoked early.
 */

export class ResultShareError extends Error {
  constructor(
    readonly code: "not_found" | "forbidden" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "ResultShareError";
  }
}

export type SharedResult = {
  token: string;
  ownerId: string;
  courseTitle: string;
  lessonTitle: string;
  score: number;
  maxScore: number;
  studentName: string | null;
  streak: number;
  level: number;
  petSpecies: PetSpecies | null;
  petStage: PetStage | null;
  expiresAt: Date;
};

export async function createResultShare(input: {
  userId: string;
  attemptId: string;
  showName: boolean;
  now?: Date;
}): Promise<{ token: string }> {
  if (!input.attemptId || input.attemptId.length > 64) {
    throw new ResultShareError("invalid", "این تلاش معتبر نیست.");
  }

  const now = input.now ?? new Date();
  const attempt = await prisma.lessonAttempt.findUnique({
    where: { id: input.attemptId },
    select: {
      userId: true,
      completedAt: true,
      user: {
        select: { name: true, currentStreak: true, level: true },
      },
    },
  });

  if (!attempt) {
    throw new ResultShareError("not_found", "این نتیجه پیدا نشد.");
  }
  if (attempt.userId !== input.userId) {
    throw new ResultShareError("forbidden", "این نتیجه مال تو نیست.");
  }
  if (!attempt.completedAt) {
    throw new ResultShareError("invalid", "این کوییز هنوز کامل نشده است.");
  }

  const pet = await getPetBond(input.userId);
  const token = createShareTokenFromBytes(randomBytes(SHARE_TOKEN_BYTES));
  const expiresAt = shareExpiryFrom(now);

  const share = await prisma.resultShare.upsert({
    where: { attemptId: input.attemptId },
    create: {
      attemptId: input.attemptId,
      token,
      showName: input.showName,
      streak: attempt.user.currentStreak,
      level: attempt.user.level,
      petSpecies: pet?.species ?? null,
      petStage: pet?.stage ?? null,
      expiresAt,
    },
    update: {
      showName: input.showName,
      streak: attempt.user.currentStreak,
      level: attempt.user.level,
      petSpecies: pet?.species ?? null,
      petStage: pet?.stage ?? null,
      expiresAt,
      revokedAt: null,
    },
    select: { token: true },
  });

  return share;
}

export async function getResultShare(
  token: string,
  now: Date = new Date(),
): Promise<SharedResult | null> {
  if (!isShareToken(token)) return null;

  const share = await prisma.resultShare.findUnique({
    where: { token },
    select: {
      token: true,
      showName: true,
      streak: true,
      level: true,
      petSpecies: true,
      petStage: true,
      expiresAt: true,
      revokedAt: true,
      attempt: {
        select: {
          userId: true,
          score: true,
          maxScore: true,
          completedAt: true,
          user: { select: { name: true } },
          lesson: {
            select: {
              title: true,
              course: { select: { title: true } },
            },
          },
        },
      },
    },
  });

  if (!share || !share.attempt.completedAt) return null;
  if (
    !isShareActive(
      { expiresAt: share.expiresAt, revokedAt: share.revokedAt },
      now,
    )
  ) {
    return null;
  }

  return {
    token: share.token,
    ownerId: share.attempt.userId,
    courseTitle: share.attempt.lesson.course.title,
    lessonTitle: share.attempt.lesson.title,
    score: share.attempt.score,
    maxScore: share.attempt.maxScore,
    studentName: firstNameFor(share.attempt.user.name, share.showName),
    streak: share.streak,
    level: share.level,
    petSpecies: share.petSpecies,
    petStage: share.petStage,
    expiresAt: share.expiresAt,
  };
}

/** Only the owner of the attempt can revoke its public link. */
export async function revokeResultShare(
  token: string,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!isShareToken(token)) return false;

  const share = await prisma.resultShare.findUnique({
    where: { token },
    select: { attempt: { select: { userId: true } } },
  });

  if (!share || share.attempt.userId !== userId) return false;

  await prisma.resultShare.update({
    where: { token },
    data: { revokedAt: now },
  });

  return true;
}
