-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'AI_SETTINGS_UPDATED';

-- CreateTable
CREATE TABLE "AiSetting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "requestsPerMinute" INTEGER NOT NULL DEFAULT 20,
    "dailyTokenBudget" INTEGER NOT NULL DEFAULT 100000,
    "tutorEnabled" BOOLEAN NOT NULL DEFAULT true,
    "feedbackEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiSetting_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AiSetting" ADD CONSTRAINT "AiSetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
