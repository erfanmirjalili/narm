import "server-only";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { formatFaNumber } from "@/domain/format";
import {
  WEEKLY_PLAN,
  buildWeeklyPlanView,
  isValidPlanTarget,
  planWeekBounds,
  type WeeklyPlanBounds,
  type WeeklyPlanView,
} from "@/domain/gamification/weekly-plan";

export class WeeklyPlanError extends Error {
  constructor(
    readonly code: "invalid",
    message: string,
  ) {
    super(message);
    this.name = "WeeklyPlanError";
  }
}

export type WeeklyPlanData = {
  bounds: WeeklyPlanBounds;
  view: WeeklyPlanView;
};

/**
 * Self-set weekly lesson target for the current Saturday-to-Friday week.
 * Progress counts distinct completed lessons inside the week; nothing locks
 * when a target is missed and no XP is paid for the target itself.
 */
export async function getWeeklyPlan(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<WeeklyPlanData> {
  const bounds = planWeekBounds(now, timeZone);
  const [plan, completed] = await Promise.all([
    prisma.weeklyPlan.findUnique({
      where: { userId_weekKey: { userId, weekKey: bounds.weekKey } },
      select: { targetLessons: true },
    }),
    prisma.lessonAttempt.findMany({
      where: {
        userId,
        completedAt: { gte: bounds.startInstant, lt: bounds.endInstant },
      },
      distinct: ["lessonId"],
      select: { lessonId: true },
    }),
  ]);

  return {
    bounds,
    view: buildWeeklyPlanView({
      weekKey: bounds.weekKey,
      targetLessons: plan?.targetLessons ?? null,
      completedLessons: completed.length,
    }),
  };
}

export async function setWeeklyPlan(
  userId: string,
  target: number,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<WeeklyPlanData> {
  if (!isValidPlanTarget(target)) {
    throw new WeeklyPlanError(
      "invalid",
      `هدف هفته باید بین ${formatFaNumber(WEEKLY_PLAN.min)} تا ${formatFaNumber(WEEKLY_PLAN.max)} درس باشد.`,
    );
  }

  const bounds = planWeekBounds(now, timeZone);
  await prisma.weeklyPlan.upsert({
    where: { userId_weekKey: { userId, weekKey: bounds.weekKey } },
    create: { userId, weekKey: bounds.weekKey, targetLessons: target },
    update: { targetLessons: target },
  });

  return getWeeklyPlan(userId, now, timeZone);
}
