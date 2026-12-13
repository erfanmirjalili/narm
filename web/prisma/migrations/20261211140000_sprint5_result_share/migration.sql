-- Opt-in public quiz result share. One row per shared attempt.
-- Links expire after a fixed window and can be revoked early by the learner.
--
-- The dev database may already contain the S5 table from an earlier build that
-- had no expiry/revocation columns, so this migration is written to upgrade in
-- place: create when missing, then add the two lifecycle columns.
CREATE TABLE IF NOT EXISTS "ResultShare" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "showName" BOOLEAN NOT NULL DEFAULT true,
    "streak" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "petSpecies" "PetSpecies",
    "petStage" "PetStage",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultShare_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ResultShare" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "ResultShare" ADD COLUMN IF NOT EXISTS "revokedAt" TIMESTAMP(3);

-- Existing rows get the standard 30-day window, measured from their creation.
UPDATE "ResultShare"
SET "expiresAt" = "createdAt" + INTERVAL '30 days'
WHERE "expiresAt" IS NULL;

ALTER TABLE "ResultShare" ALTER COLUMN "expiresAt" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ResultShare_token_key" ON "ResultShare"("token");
CREATE UNIQUE INDEX IF NOT EXISTS "ResultShare_attemptId_key" ON "ResultShare"("attemptId");
CREATE INDEX IF NOT EXISTS "ResultShare_createdAt_idx" ON "ResultShare"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ResultShare_attemptId_fkey'
  ) THEN
    ALTER TABLE "ResultShare" ADD CONSTRAINT "ResultShare_attemptId_fkey"
      FOREIGN KEY ("attemptId") REFERENCES "LessonAttempt"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
