import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { displayStreak } from "@/domain/gamification/daily";
import { localDayStart } from "@/domain/local-day";
import { avatarFor } from "@/domain/settings/options";
import { safeReturnTo } from "./redirects";

export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  xp: number;
  level: number;
  /** Streak that is still alive today; 0 when it was broken. */
  streak: number;
  /** IANA zone that defines this user's day boundaries (S4-C). */
  timeZone: string;
  /** Last counted activity day; used for companion timing. */
  lastActiveDay: Date | null;
  /** Avatar allow-list key (S4-C). */
  avatar: string;
  /** Earned streak-grace cards available to cover missed days. */
  streakGraceCards: number;
};

/**
 * The session token only carries the user id and role. Everything the UI shows
 * (XP, level, name) is read fresh from the database so it can never go stale
 * after a quiz attempt.
 *
 * Wrapped in React `cache` so the authenticated layout and the page it renders
 * share one auth/session read and one user query per server request instead of
 * running both twice.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      xp: true,
      level: true,
      currentStreak: true,
      lastActiveDay: true,
      timeZone: true,
      avatar: true,
      streakGraceCards: true,
    },
  });

  if (!user) return null;

  const { currentStreak, lastActiveDay, streakGraceCards, ...profile } = user;

  return {
    ...profile,
    lastActiveDay,
    // Legacy/unknown avatar keys still render as the default pixel avatar.
    avatar: avatarFor(profile.avatar).key,
    streakGraceCards,
    streak: displayStreak({
      lastActiveDay,
      today: localDayStart(new Date(), profile.timeZone),
      currentStreak,
      graceCards: streakGraceCards,
    }),
  };
});

export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(safeReturnTo(returnTo))}`);
  }
  return user;
}

export async function requireRole(role: Role, returnTo?: string): Promise<CurrentUser> {
  const user = await requireUser(returnTo);

  if (user.role !== role && user.role !== "ADMIN") {
    redirect("/courses?error=forbidden");
  }

  return user;
}
