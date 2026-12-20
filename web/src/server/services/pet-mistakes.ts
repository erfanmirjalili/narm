import "server-only";
import { localDayKey, localDayStart } from "@/domain/local-day";
import {
  PET_MISTAKE_RECENT_DAYS,
  pickDailyPetMistake,
} from "@/domain/learning/pet-mistakes";
import { isFeatureEnabled } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { getWeakLessons } from "@/server/db/adaptive";
import { recordEvidence } from "@/server/services/evidence";

export type PetMistakeErrorCode =
  | "invalid"
  | "conflict"
  | "not_found"
  | "disabled";

export class PetMistakeError extends Error {
  constructor(
    public readonly code: PetMistakeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PetMistakeError";
  }
}

export type PetMistakeView = {
  mistakeId: string;
  dayKey: string;
  claim: string;
  prompt: string;
  explanation: string;
  takeaway: string | null;
  options: { id: string; text: string }[];
  answered: boolean;
  selectedOptionId: string | null;
  selectedText: string | null;
  isCorrect: boolean | null;
  correctOptionId: string | null;
  correctText: string | null;
  lesson: {
    title: string;
    slug: string;
    courseSlug: string;
  } | null;
};

const mistakeInclude = {
  options: { orderBy: { order: "asc" as const } },
  lesson: {
    select: {
      title: true,
      slug: true,
      course: { select: { slug: true } },
    },
  },
} as const;

type MistakeDayRow = {
  day: Date;
  mistakeId: string;
  selectedOptionId: string | null;
  isCorrect: boolean | null;
  mistake: {
    id: string;
    prompt: string;
    claim: string;
    explanation: string;
    takeaway: string | null;
    options: { id: string; text: string; isCorrect: boolean }[];
    lesson: {
      title: string;
      slug: string;
      course: { slug: string };
    } | null;
  };
};

function ensureEnabled(): void {
  if (!isFeatureEnabled("petMistakes")) {
    throw new PetMistakeError("disabled", "این بخش در حال حاضر فعال نیست.");
  }
}

function toView(row: MistakeDayRow): PetMistakeView {
  const answered = row.selectedOptionId !== null;
  const selected = answered
    ? row.mistake.options.find((option) => option.id === row.selectedOptionId) ?? null
    : null;
  const correct = answered
    ? row.mistake.options.find((option) => option.isCorrect) ?? null
    : null;

  return {
    mistakeId: row.mistake.id,
    dayKey: row.day.toISOString().slice(0, 10),
    claim: row.mistake.claim,
    prompt: row.mistake.prompt,
    explanation: row.mistake.explanation,
    takeaway: row.mistake.takeaway,
    options: row.mistake.options.map((option) => ({
      id: option.id,
      text: option.text,
    })),
    answered,
    selectedOptionId: row.selectedOptionId,
    selectedText: selected?.text ?? null,
    isCorrect: row.isCorrect,
    correctOptionId: correct?.id ?? null,
    correctText: correct?.text ?? null,
    lesson: row.mistake.lesson
      ? {
          title: row.mistake.lesson.title,
          slug: row.mistake.lesson.slug,
          courseSlug: row.mistake.lesson.course.slug,
        }
      : null,
  };
}

function rowInclude() {
  return {
    mistake: { include: mistakeInclude },
  } satisfies import("@prisma/client").Prisma.PetMistakeDayInclude;
}

/**
 * Returns the learner's frozen pet-mistake assignment for their current local
 * day. If the day has not been assigned yet, selects one deterministically and
 * inserts it with `skipDuplicates`, so concurrent requests and multiple devices
 * all see the same first pick even if weak lessons change later in the day.
 */
export async function getOrCreateDailyPetMistake(
  userId: string,
  now = new Date(),
  timeZoneOverride?: string,
): Promise<PetMistakeView | null> {
  ensureEnabled();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timeZone: true },
  });
  if (!user) return null;
  const timeZone = timeZoneOverride ?? user.timeZone;
  const dayKey = localDayKey(now, timeZone);
  const day = localDayStart(now, timeZone);

  const existing = await prisma.petMistakeDay.findUnique({
    where: { userId_day: { userId, day } },
    include: rowInclude(),
  });
  if (existing) return toView(existing);

  const activeMistakes = await prisma.petMistake.findMany({
    where: { active: true },
    select: { id: true, lessonId: true, order: true, active: true },
  });
  if (activeMistakes.length === 0) return null;

  const [recentRows, weakLessons, studiedRows] = await Promise.all([
    prisma.petMistakeDay.findMany({
      where: { userId },
      orderBy: { day: "desc" },
      take: PET_MISTAKE_RECENT_DAYS,
      select: { mistakeId: true },
    }),
    getWeakLessons(userId, now),
    prisma.lessonAttempt.findMany({
      where: { userId, completedAt: { not: null } },
      distinct: ["lessonId"],
      select: { lessonId: true },
    }),
  ]);

  const picked = pickDailyPetMistake({
    mistakes: activeMistakes,
    userId,
    dayKey,
    weakLessonIds: weakLessons.map((lesson) => lesson.lessonId),
    studiedLessonIds: studiedRows.map((row) => row.lessonId),
    recentMistakeIds: recentRows.map((row) => row.mistakeId),
  });
  if (!picked) return null;

  await prisma.petMistakeDay.createMany({
    data: [{ userId, day, mistakeId: picked.id, createdAt: now }],
    skipDuplicates: true,
  });

  const frozen = await prisma.petMistakeDay.findUnique({
    where: { userId_day: { userId, day } },
    include: rowInclude(),
  });
  return frozen ? toView(frozen) : null;
}

/**
 * Records the single answer for today's frozen pet mistake. A conditional
 * update guarantees at most one winner under concurrent requests. It records
 * evidence only and touches no XP, bond, care, streak or quest state.
 */
export async function answerDailyPetMistake(input: {
  userId: string;
  mistakeId: string;
  optionId: string;
  now?: Date;
}): Promise<PetMistakeView> {
  ensureEnabled();
  const now = input.now ?? new Date();

  const current = await getOrCreateDailyPetMistake(input.userId, now);
  if (!current) {
    throw new PetMistakeError("not_found", "اشتباه رایج امروز پیدا نشد.");
  }
  if (current.mistakeId !== input.mistakeId) {
    throw new PetMistakeError(
      "invalid",
      "این سؤال، سؤال امروز تو نیست. صفحه را تازه کن.",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { timeZone: true },
  });
  if (!user) {
    throw new PetMistakeError("not_found", "حساب کاربری پیدا نشد.");
  }
  const day = localDayStart(now, user.timeZone);
  const dayRow = await prisma.petMistakeDay.findUnique({
    where: { userId_day: { userId: input.userId, day } },
    include: {
      mistake: {
        include: {
          options: { orderBy: { order: "asc" } },
          lesson: { select: { id: true } },
        },
      },
    },
  });
  if (!dayRow) {
    throw new PetMistakeError("not_found", "اشتباه رایج امروز پیدا نشد.");
  }

  const option = dayRow.mistake.options.find(
    (item) => item.id === input.optionId,
  );
  if (!option) {
    throw new PetMistakeError("invalid", "گزینهٔ انتخابی معتبر نیست.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const claim = await tx.petMistakeDay.updateMany({
      where: { id: dayRow.id, answeredAt: null },
      data: {
        selectedOptionId: option.id,
        isCorrect: option.isCorrect,
        answeredAt: now,
      },
    });
    if (claim.count === 0) {
      throw new PetMistakeError(
        "conflict",
        "برای اشتباه امروز فقط یک بار می‌توانی پاسخ ثبت کنی.",
      );
    }

    const lessonId = dayRow.mistake.lesson?.id ?? null;
    if (lessonId) {
      const localDay = localDayKey(now, await timeZoneFor(tx, input.userId));
      await recordEvidence(tx, [
        {
          userId: input.userId,
          lessonId,
          questionId: null,
          kind: "DIAGNOSE",
          source: "PET_MISTAKE",
          sourceId: dayRow.id,
          eventKey: `pet:${input.userId}:${localDay}`,
          isCorrect: option.isCorrect,
          helpLevel: "NONE",
          occurredAt: now,
        },
      ]);
    }

    return tx.petMistakeDay.findUniqueOrThrow({
      where: { id: dayRow.id },
      include: rowInclude(),
    });
  });

  return toView(updated);
}

async function timeZoneFor(
  tx: import("@prisma/client").Prisma.TransactionClient,
  userId: string,
): Promise<string> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { timeZone: true },
  });
  return user?.timeZone ?? "Asia/Tehran";
}
