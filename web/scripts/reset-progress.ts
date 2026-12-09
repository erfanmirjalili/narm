import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * Development-only progress reset.
 *
 * Deletes a learner's attempts and XP events, then puts `User.xp`/`User.level`
 * back to 0/1 so the lessons can be played again from scratch. Accounts,
 * enrollments and content are untouched.
 *
 * Usage:
 *   npm run db:reset-progress -- learner@example.com
 *   npm run db:reset-progress -- --all
 */
const prisma = new PrismaClient();

async function resetAll() {
  const result = await prisma.$transaction(async (tx) => {
    const attempts = await tx.lessonAttempt.deleteMany();
    const events = await tx.xpEvent.deleteMany();
    const days = await tx.streakDay.deleteMany();
    const users = await tx.user.updateMany({
      data: {
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDay: null,
      },
    });
    return {
      attempts: attempts.count,
      events: events.count,
      days: days.count,
      users: users.count,
    };
  });

  console.log(
    `Reset ${result.users} user(s): removed ${result.attempts} attempt(s), ${result.events} XP event(s) and ${result.days} streak day(s).`,
  );
}

async function resetOne(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, xp: true },
  });

  if (!user) {
    console.error(`No account found for ${email}.`);
    process.exitCode = 1;
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const attempts = await tx.lessonAttempt.deleteMany({
      where: { userId: user.id },
    });
    const events = await tx.xpEvent.deleteMany({ where: { userId: user.id } });
    const days = await tx.streakDay.deleteMany({ where: { userId: user.id } });
    await tx.user.update({
      where: { id: user.id },
      data: {
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDay: null,
      },
    });
    return { attempts: attempts.count, events: events.count, days: days.count };
  });

  console.log(
    `Reset ${user.name ?? user.email} (${user.email}): ${user.xp} XP -> 0, removed ${result.attempts} attempt(s), ${result.events} XP event(s) and ${result.days} streak day(s).`,
  );
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROGRESS_RESET !== "1") {
    throw new Error(
      "Refusing to reset progress in production. Set ALLOW_PROGRESS_RESET=1 to override.",
    );
  }

  const target = process.argv[2]?.trim();

  if (!target) {
    console.error(
      "Usage: npm run db:reset-progress -- <email> | --all",
    );
    process.exitCode = 1;
    return;
  }

  if (target === "--all") {
    await resetAll();
    return;
  }

  await resetOne(target.toLowerCase());
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
