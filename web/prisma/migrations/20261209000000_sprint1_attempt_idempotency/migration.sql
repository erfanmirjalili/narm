-- AlterTable
ALTER TABLE "LessonAttempt" ADD COLUMN     "idempotencyKey" TEXT;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "acceptedAnswers" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "XpEvent" ADD COLUMN     "sourceId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "LessonAttempt_userId_idempotencyKey_key" ON "LessonAttempt"("userId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "XpEvent_userId_reason_sourceId_key" ON "XpEvent"("userId", "reason", "sourceId");
