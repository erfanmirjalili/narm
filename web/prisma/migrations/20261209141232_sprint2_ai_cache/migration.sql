-- CreateTable
CREATE TABLE "AiQuizGeneration" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "lessonSlug" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "output" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiQuizGeneration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AiQuizGeneration_cacheKey_key" ON "AiQuizGeneration"("cacheKey");

-- CreateIndex
CREATE INDEX "AiQuizGeneration_lessonSlug_idx" ON "AiQuizGeneration"("lessonSlug");

-- CreateIndex
CREATE INDEX "AiQuizGeneration_createdAt_idx" ON "AiQuizGeneration"("createdAt");
