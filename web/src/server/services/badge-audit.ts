import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE, localDayStart } from "@/domain/local-day";
import { displayStreak } from "@/domain/gamification/daily";
import type { BadgeStats } from "@/domain/gamification/badges";
import {
  BADGE_AUDIT_CAVEAT,
  auditBadgeCatalog,
  auditLearnerBadges,
  summarizeLearnerBadgeAudit,
  type BadgeCatalogAuditSummary,
  type CatalogBadgeAudit,
  type LearnerBadgeAuditSummary,
} from "@/domain/gamification/badge-audit";
import { collectBadgeStats } from "./badges";

/**
 * Read-only badge audit services (Package C1). The learner view powers badge
 * progress on `/achievements`; the admin view powers `/admin/badges`. Neither
 * service writes a badge, XP, streak or access row.
 */

export type AchievementBadgeProgress = {
  current: number;
  target: number;
  percent: number;
  label: string;
  eligibleNow: boolean;
};

export type AchievementBadgeView = {
  code: string;
  title: string;
  description: string;
  order: number;
  earnedAt: Date | null;
  valid: boolean;
  progress: AchievementBadgeProgress | null;
  issues: string[];
};

export type AchievementAudit = {
  badges: AchievementBadgeView[];
  summary: LearnerBadgeAuditSummary;
  stats: BadgeStats;
  caveat: string;
};

export async function getAchievementAudit(
  userId: string,
  now: Date = new Date(),
): Promise<AchievementAudit> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      currentStreak: true,
      level: true,
      lastActiveDay: true,
      streakGraceCards: true,
      timeZone: true,
    },
  });

  const timeZone = user?.timeZone ?? APP_TIME_ZONE;
  const currentStreak = user
    ? displayStreak({
        lastActiveDay: user.lastActiveDay,
        today: localDayStart(now, timeZone),
        currentStreak: user.currentStreak,
        graceCards: user.streakGraceCards,
      })
    : 0;

  const [badges, earned, stats] = await Promise.all([
    prisma.badge.findMany({
      where: { active: true },
      orderBy: [{ order: "asc" }, { code: "asc" }],
      select: {
        code: true,
        title: true,
        description: true,
        criteria: true,
        threshold: true,
        active: true,
        order: true,
      },
    }),
    prisma.userBadge.findMany({
      where: { userId, badge: { active: true } },
      select: { earnedAt: true, badge: { select: { code: true } } },
    }),
    collectBadgeStats(prisma, userId, {
      currentStreak,
      level: user?.level ?? 1,
    }),
  ]);

  const earnedByCode = new Map(
    earned.map((row) => [row.badge.code, row.earnedAt] as const),
  );
  const auditRows = auditLearnerBadges(badges, stats, new Set(earnedByCode.keys()));
  const auditByCode = new Map(auditRows.map((row) => [row.code, row] as const));

  const badgeViews: AchievementBadgeView[] = badges.map((badge) => {
    const audit = auditByCode.get(badge.code);
    const earnedAt = earnedByCode.get(badge.code) ?? null;
    const earnedNow = earnedAt !== null;
    const progress: AchievementBadgeProgress | null =
      audit &&
      audit.valid &&
      !earnedNow &&
      audit.target !== null &&
      audit.current !== null &&
      audit.progressLabel
        ? {
            current: audit.current,
            target: audit.target,
            percent: audit.percent,
            label: audit.progressLabel,
            eligibleNow: audit.eligibleNow,
          }
        : null;

    return {
      code: badge.code,
      title: badge.title,
      description: badge.description,
      order: badge.order,
      earnedAt,
      valid: audit?.valid ?? false,
      progress,
      issues: audit?.issues ?? [],
    };
  });

  return {
    badges: badgeViews,
    summary: summarizeLearnerBadgeAudit(auditRows),
    stats,
    caveat: BADGE_AUDIT_CAVEAT,
  };
}

export type AdminBadgeAudit = {
  rows: CatalogBadgeAudit[];
  summary: BadgeCatalogAuditSummary;
  caveat: string;
};

const CANDIDATE_ROLES: Role[] = ["LEARNER", "TEACHER"];

export async function getAdminBadgeAudit(
  now: Date = new Date(),
): Promise<AdminBadgeAudit> {
  const [badges, users, attempts, friendships, awards] = await Promise.all([
    prisma.badge.findMany({
      orderBy: [{ order: "asc" }, { code: "asc" }],
      select: {
        code: true,
        title: true,
        description: true,
        criteria: true,
        threshold: true,
        active: true,
        order: true,
      },
    }),
    prisma.user.findMany({
      where: { role: { in: CANDIDATE_ROLES } },
      select: {
        id: true,
        currentStreak: true,
        level: true,
        lastActiveDay: true,
        streakGraceCards: true,
        timeZone: true,
      },
    }),
    prisma.lessonAttempt.findMany({
      where: { user: { role: { in: CANDIDATE_ROLES } } },
      select: {
        userId: true,
        lessonId: true,
        score: true,
        maxScore: true,
        completedAt: true,
        _count: { select: { answers: true } },
      },
    }),
    prisma.friendship.findMany({
      where: { status: "ACCEPTED" },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.userBadge.findMany({
      where: { user: { role: { in: CANDIDATE_ROLES } } },
      select: { userId: true, badge: { select: { code: true } } },
    }),
  ]);

  const friendCounts = new Map<string, number>();
  for (const friendship of friendships) {
    friendCounts.set(
      friendship.requesterId,
      (friendCounts.get(friendship.requesterId) ?? 0) + 1,
    );
    friendCounts.set(
      friendship.addresseeId,
      (friendCounts.get(friendship.addresseeId) ?? 0) + 1,
    );
  }

  const attemptsByUser = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    const list = attemptsByUser.get(attempt.userId) ?? [];
    list.push(attempt);
    attemptsByUser.set(attempt.userId, list);
  }

  const earnedByUser = new Map<string, Set<string>>();
  for (const award of awards) {
    const codes = earnedByUser.get(award.userId) ?? new Set<string>();
    codes.add(award.badge.code);
    earnedByUser.set(award.userId, codes);
  }

  const userFacts = users.map((user) => {
    const rows = attemptsByUser.get(user.id) ?? [];
    const completed = rows.filter((row) => row.completedAt !== null);
    const lessons = new Set(completed.map((row) => row.lessonId));
    const perfect = completed.filter(
      (row) => row.maxScore > 0 && row.score === row.maxScore,
    ).length;
    const totalAnswers = rows.reduce(
      (sum, row) => sum + row._count.answers,
      0,
    );
    const timeZone = user.timeZone || APP_TIME_ZONE;
    const stats: BadgeStats = {
      lessonsCompleted: lessons.size,
      perfectQuizzes: perfect,
      currentStreak: displayStreak({
        lastActiveDay: user.lastActiveDay,
        today: localDayStart(now, timeZone),
        currentStreak: user.currentStreak,
        graceCards: user.streakGraceCards,
      }),
      level: Math.max(1, user.level),
      friends: friendCounts.get(user.id) ?? 0,
      totalAnswers,
    };
    return {
      userId: user.id,
      stats,
      earnedCodes: earnedByUser.get(user.id) ?? new Set<string>(),
    };
  });

  const catalog = auditBadgeCatalog(badges, userFacts);
  return { ...catalog, caveat: BADGE_AUDIT_CAVEAT };
}
