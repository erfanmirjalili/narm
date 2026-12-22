import "server-only";
import { prisma } from "@/lib/prisma";
import {
  calibrationFor,
  type CalibrationSummary,
} from "@/domain/learning/calibration";

/**
 * Read-only calibration summary across every answer where the learner chose to
 * record a confidence rating. Answers without a rating are ignored.
 */
export async function getCalibrationSummary(
  userId: string,
): Promise<CalibrationSummary> {
  const rows = await prisma.attemptAnswer.findMany({
    where: {
      attempt: { userId, completedAt: { not: null } },
      confidence: { not: null },
    },
    orderBy: { attempt: { createdAt: "asc" } },
    select: { isCorrect: true, confidence: true },
  });

  return calibrationFor(
    rows.map((row) => ({
      isCorrect: row.isCorrect,
      confidence: row.confidence,
    })),
  );
}
