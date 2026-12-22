-- Package B: additive learner-owned growth tools. Existing rows remain valid.

-- Optional per-answer confidence for calibration (null = not asked/skipped).
ALTER TABLE "AttemptAnswer" ADD COLUMN "confidence" INTEGER;

-- CreateTable
CREATE TABLE "PersonalRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedArenaResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scenarioSlug" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "profileKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedArenaResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyPact" (
    "id" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "responderId" TEXT NOT NULL,
    "targetLessons" INTEGER NOT NULL DEFAULT 3,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyPact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "targetLessons" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PersonalRule_userId_questionId_key" ON "PersonalRule"("userId", "questionId");

-- CreateIndex
CREATE INDEX "PersonalRule_userId_updatedAt_idx" ON "PersonalRule"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SavedArenaResult_userId_code_key" ON "SavedArenaResult"("userId", "code");

-- CreateIndex
CREATE INDEX "SavedArenaResult_userId_createdAt_idx" ON "SavedArenaResult"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudyPact_pairKey_weekKey_key" ON "StudyPact"("pairKey", "weekKey");

-- CreateIndex
CREATE INDEX "StudyPact_responderId_weekKey_idx" ON "StudyPact"("responderId", "weekKey");

-- CreateIndex
CREATE INDEX "StudyPact_requesterId_weekKey_idx" ON "StudyPact"("requesterId", "weekKey");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyPlan_userId_weekKey_key" ON "WeeklyPlan"("userId", "weekKey");

-- CreateIndex
CREATE INDEX "WeeklyPlan_userId_updatedAt_idx" ON "WeeklyPlan"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "PersonalRule" ADD CONSTRAINT "PersonalRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRule" ADD CONSTRAINT "PersonalRule_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRule" ADD CONSTRAINT "PersonalRule_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedArenaResult" ADD CONSTRAINT "SavedArenaResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyPact" ADD CONSTRAINT "StudyPact_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyPact" ADD CONSTRAINT "StudyPact_responderId_fkey" FOREIGN KEY ("responderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlan" ADD CONSTRAINT "WeeklyPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
