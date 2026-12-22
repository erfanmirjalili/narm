-- CreateTable
CREATE TABLE "ArenaAggregatePlay" (
    "id" TEXT NOT NULL,
    "scenarioSlug" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArenaAggregatePlay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ArenaAggregatePlay_weekKey_scenarioSlug_score_idx" ON "ArenaAggregatePlay"("weekKey", "scenarioSlug", "score");

-- CreateIndex
CREATE INDEX "ArenaAggregatePlay_createdAt_idx" ON "ArenaAggregatePlay"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ArenaAggregatePlay_weekKey_scenarioSlug_fingerprint_key" ON "ArenaAggregatePlay"("weekKey", "scenarioSlug", "fingerprint");
