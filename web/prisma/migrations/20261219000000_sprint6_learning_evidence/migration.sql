-- CreateEnum
CREATE TYPE "EvidenceKind" AS ENUM ('DIAGNOSE', 'APPLY', 'DELAYED', 'CONFIDENCE');

-- CreateEnum
CREATE TYPE "HelpLevel" AS ENUM ('NONE', 'HINT', 'FULL');

-- CreateEnum
CREATE TYPE "LearningEvidenceSource" AS ENUM ('QUIZ_ATTEMPT', 'REVIEW', 'CASE_CAUSE', 'CASE_CORRECTION', 'CASE_VERIFICATION', 'PET_MISTAKE');

-- CreateEnum
CREATE TYPE "VerificationKind" AS ENUM ('TRANSFER', 'RECALL');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('CAUSE', 'CORRECTION', 'WAITING', 'VERIFICATION', 'CLOSED');

-- CreateEnum
CREATE TYPE "CaseStage" AS ENUM ('CAUSE', 'CORRECTION', 'VERIFICATION');

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "misconception" TEXT,
ADD COLUMN     "takeaway" TEXT;

-- CreateTable
CREATE TABLE "LearningEvidence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "questionId" TEXT,
    "kind" "EvidenceKind" NOT NULL,
    "source" "LearningEvidenceSource" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "helpLevel" "HelpLevel" NOT NULL DEFAULT 'NONE',
    "verificationKind" "VerificationKind",
    "confidence" INTEGER,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseFile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'CAUSE',
    "activeKey" TEXT,
    "dueAt" TIMESTAMP(3),
    "paidXp" INTEGER NOT NULL DEFAULT 0,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseFileAnswer" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "stage" "CaseStage" NOT NULL,
    "attempt" INTEGER NOT NULL,
    "requestKey" TEXT NOT NULL,
    "questionId" TEXT,
    "selectedKey" TEXT,
    "selectedOptionId" TEXT,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "result" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseFileAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseRewardClaim" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "rawXp" INTEGER NOT NULL,
    "paidXp" INTEGER NOT NULL,
    "capped" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseRewardClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetMistake" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT,
    "claim" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "takeaway" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PetMistake_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetMistakeOption" (
    "id" TEXT NOT NULL,
    "mistakeId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PetMistakeOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetMistakeDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "mistakeId" TEXT NOT NULL,
    "selectedOptionId" TEXT,
    "isCorrect" BOOLEAN,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PetMistakeDay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LearningEvidence_eventKey_key" ON "LearningEvidence"("eventKey");

-- CreateIndex
CREATE INDEX "LearningEvidence_userId_lessonId_occurredAt_idx" ON "LearningEvidence"("userId", "lessonId", "occurredAt");

-- CreateIndex
CREATE INDEX "LearningEvidence_userId_kind_isCorrect_idx" ON "LearningEvidence"("userId", "kind", "isCorrect");

-- CreateIndex
CREATE INDEX "LearningEvidence_userId_source_sourceId_idx" ON "LearningEvidence"("userId", "source", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseFile_activeKey_key" ON "CaseFile"("activeKey");

-- CreateIndex
CREATE INDEX "CaseFile_userId_status_dueAt_idx" ON "CaseFile"("userId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "CaseFile_userId_createdAt_idx" ON "CaseFile"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CaseFileAnswer_caseId_idx" ON "CaseFileAnswer"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseFileAnswer_caseId_stage_attempt_key" ON "CaseFileAnswer"("caseId", "stage", "attempt");

-- CreateIndex
CREATE UNIQUE INDEX "CaseFileAnswer_caseId_requestKey_key" ON "CaseFileAnswer"("caseId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "CaseRewardClaim_caseId_key" ON "CaseRewardClaim"("caseId");

-- CreateIndex
CREATE INDEX "CaseRewardClaim_userId_createdAt_idx" ON "CaseRewardClaim"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CaseRewardClaim_userId_questionId_key" ON "CaseRewardClaim"("userId", "questionId");

-- CreateIndex
CREATE INDEX "PetMistake_active_order_idx" ON "PetMistake"("active", "order");

-- CreateIndex
CREATE INDEX "PetMistake_lessonId_idx" ON "PetMistake"("lessonId");

-- CreateIndex
CREATE INDEX "PetMistakeOption_mistakeId_order_idx" ON "PetMistakeOption"("mistakeId", "order");

-- CreateIndex
CREATE INDEX "PetMistakeDay_userId_createdAt_idx" ON "PetMistakeDay"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PetMistakeDay_mistakeId_idx" ON "PetMistakeDay"("mistakeId");

-- CreateIndex
CREATE UNIQUE INDEX "PetMistakeDay_userId_day_key" ON "PetMistakeDay"("userId", "day");

-- AddForeignKey
ALTER TABLE "LearningEvidence" ADD CONSTRAINT "LearningEvidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningEvidence" ADD CONSTRAINT "LearningEvidence_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningEvidence" ADD CONSTRAINT "LearningEvidence_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFile" ADD CONSTRAINT "CaseFile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFile" ADD CONSTRAINT "CaseFile_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFile" ADD CONSTRAINT "CaseFile_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFileAnswer" ADD CONSTRAINT "CaseFileAnswer_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFileAnswer" ADD CONSTRAINT "CaseFileAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFileAnswer" ADD CONSTRAINT "CaseFileAnswer_selectedOptionId_fkey" FOREIGN KEY ("selectedOptionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseRewardClaim" ADD CONSTRAINT "CaseRewardClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseRewardClaim" ADD CONSTRAINT "CaseRewardClaim_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseRewardClaim" ADD CONSTRAINT "CaseRewardClaim_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetMistake" ADD CONSTRAINT "PetMistake_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetMistakeOption" ADD CONSTRAINT "PetMistakeOption_mistakeId_fkey" FOREIGN KEY ("mistakeId") REFERENCES "PetMistake"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetMistakeDay" ADD CONSTRAINT "PetMistakeDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetMistakeDay" ADD CONSTRAINT "PetMistakeDay_mistakeId_fkey" FOREIGN KEY ("mistakeId") REFERENCES "PetMistake"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetMistakeDay" ADD CONSTRAINT "PetMistakeDay_selectedOptionId_fkey" FOREIGN KEY ("selectedOptionId") REFERENCES "PetMistakeOption"("id") ON DELETE SET NULL ON UPDATE CASCADE;

