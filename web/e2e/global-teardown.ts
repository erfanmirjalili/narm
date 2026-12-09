import { PrismaClient } from "@prisma/client";

/**
 * Removes accounts created by the E2E suite (`*@narm.test`).
 * Seeded demo accounts use `@narm.dev` and are never touched.
 */
export default async function globalTeardown() {
  const prisma = new PrismaClient();

  try {
    const result = await prisma.user.deleteMany({
      where: { email: { endsWith: "@narm.test" } },
    });
    console.log(`[e2e] removed ${result.count} test user(s)`);
  } finally {
    await prisma.$disconnect();
  }
}
