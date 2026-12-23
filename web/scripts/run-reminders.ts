import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { runDueStudyReminders } from "../src/server/services/study-reminders";

/**
 * Runs one pass of the optional streak reminder scheduler locally.
 * Production deployments can call `GET/POST /api/reminders/run` hourly with
 * `Authorization: Bearer $REMINDER_CRON_SECRET` instead.
 */
async function main() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is required to build reminder links.");
  }
  const result = await runDueStudyReminders({ baseUrl });
  console.log(
    `Reminders: ${result.sent} sent, ${result.failed} failed, ${result.due} due.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
