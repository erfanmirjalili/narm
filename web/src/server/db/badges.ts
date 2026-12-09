import "server-only";
import { prisma } from "@/lib/prisma";

export type BadgeCard = {
  code: string;
  title: string;
  description: string;
  order: number;
  earnedAt: Date | null;
};

/** The full badge library for `/achievements`, earned and locked. */
export async function getBadgeLibrary(userId: string): Promise<BadgeCard[]> {
  const [badges, earned] = await Promise.all([
    prisma.badge.findMany({
      where: { active: true },
      orderBy: { order: "asc" },
      select: {
        code: true,
        title: true,
        description: true,
        order: true,
      },
    }),
    prisma.userBadge.findMany({
      where: { userId },
      select: { earnedAt: true, badge: { select: { code: true } } },
    }),
  ]);

  const earnedByCode = new Map(
    earned.map((row) => [row.badge.code, row.earnedAt] as const),
  );

  return badges.map((badge) => ({
    ...badge,
    earnedAt: earnedByCode.get(badge.code) ?? null,
  }));
}

export type BadgeSummary = {
  earnedCount: number;
  totalCount: number;
  lockedCount: number;
  recent: { code: string; title: string; description: string; earnedAt: Date }[];
};

/** Compact dashboard view: newest badges plus the library progress. */
export async function getBadgeSummary(userId: string): Promise<BadgeSummary> {
  const [totalCount, earnedCount, earned] = await Promise.all([
    prisma.badge.count({ where: { active: true } }),
    // A real count: capping the rows with `take` would cap the number shown.
    prisma.userBadge.count({ where: { userId, badge: { active: true } } }),
    prisma.userBadge.findMany({
      where: { userId, badge: { active: true } },
      orderBy: { earnedAt: "desc" },
      take: 3,
      select: {
        earnedAt: true,
        badge: {
          select: { code: true, title: true, description: true, active: true },
        },
      },
    }),
  ]);

  return {
    earnedCount,
    totalCount,
    lockedCount: Math.max(0, totalCount - earnedCount),
    recent: earned.map((row) => ({
      code: row.badge.code,
      title: row.badge.title,
      description: row.badge.description,
      earnedAt: row.earnedAt,
    })),
  };
}
