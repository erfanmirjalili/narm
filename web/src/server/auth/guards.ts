import "server-only";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { displayStreak } from "@/domain/gamification/daily";
import { localDayStart } from "@/domain/local-day";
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
};

/**
 * The session token only carries the user id and role. Everything the UI shows
 * (XP, level, name) is read fresh from the database so it can never go stale
 * after a quiz attempt.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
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
    },
  });

  if (!user) return null;

  const { currentStreak, lastActiveDay, ...profile } = user;

  return {
    ...profile,
    streak: displayStreak({
      lastActiveDay,
      today: localDayStart(new Date()),
      currentStreak,
    }),
  };
}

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
