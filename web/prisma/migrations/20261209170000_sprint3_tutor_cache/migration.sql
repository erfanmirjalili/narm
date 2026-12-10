-- Cache for validated learner-facing AI responses (S3-D).
CREATE TABLE "AiResponseCache" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "output" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiResponseCache_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiResponseCache_cacheKey_key" ON "AiResponseCache"("cacheKey");
CREATE INDEX "AiResponseCache_feature_idx" ON "AiResponseCache"("feature");
CREATE INDEX "AiResponseCache_createdAt_idx" ON "AiResponseCache"("createdAt");
