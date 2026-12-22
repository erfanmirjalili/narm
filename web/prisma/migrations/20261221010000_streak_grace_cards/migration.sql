-- Earned streak-grace cards. Additive column with a safe default so existing
-- learners start with zero cards and no backfill is required.
ALTER TABLE "User" ADD COLUMN "streakGraceCards" INTEGER NOT NULL DEFAULT 0;
