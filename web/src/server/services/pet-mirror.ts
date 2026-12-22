import "server-only";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE, localDayStart } from "@/domain/local-day";
import { displayStreak } from "@/domain/gamification/daily";
import {
  buildPetLearningMirror,
  type PetLearningMirror,
} from "@/domain/pet-mirror";
import { getAdaptiveSummary } from "@/server/db/adaptive";
import { getMasteryMap } from "@/server/db/mastery";
import { getCalibrationSummary } from "@/server/services/calibration";

/**
 * Read-only learning mirror for the pet page. Every fact is derived from
 * persisted rows; the mirror never writes care, bond XP, streaks or access.
 */
export async function getPetLearningMirror(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetLearningMirror> {
  const today = localDayStart(now, timeZone);
  const [completedLessons, adaptive, masteryMap, calibration, personalRules, user] =
    await Promise.all([
      prisma.lessonAttempt.findMany({
        where: { userId, completedAt: { not: null } },
        distinct: ["lessonId"],
        select: { lessonId: true },
      }),
      getAdaptiveSummary(userId, now, timeZone),
      getMasteryMap(userId, now),
      getCalibrationSummary(userId),
      prisma.personalRule.count({ where: { userId } }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          currentStreak: true,
          lastActiveDay: true,
          streakGraceCards: true,
        },
      }),
    ]);

  const weakTopic = adaptive.weakTopics[0] ?? null;
  const secureLesson =
    masteryMap.courses
      .flatMap((course) => course.lessons)
      .filter((lesson) => lesson.mastery.status === "secure")
      .sort((a, b) => b.mastery.score - a.mastery.score)[0] ?? null;

  const currentStreak = user
    ? displayStreak({
        lastActiveDay: user.lastActiveDay,
        today,
        currentStreak: user.currentStreak,
        graceCards: user.streakGraceCards,
      })
    : 0;

  return buildPetLearningMirror({
    lessonsCompleted: completedLessons.length,
    activeDays: adaptive.week.totals.activeDays,
    answers: adaptive.week.totals.answers,
    correctAnswers: adaptive.week.totals.correct,
    currentStreak,
    weakLesson: weakTopic
      ? {
          title: weakTopic.title,
          accuracy: Math.round(weakTopic.accuracy * 100),
          answers: weakTopic.answers,
        }
      : null,
    secureLessonTitle: secureLesson?.title ?? null,
    calibrationTone: calibration.rated === 0 ? "none" : calibration.tone,
    personalRules,
  });
}
