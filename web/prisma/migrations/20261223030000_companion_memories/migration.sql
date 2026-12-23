-- Companion that remembers — additive only.
--
-- `Pet` gains a one-time chosen name, adoption timestamp and an optional
-- keepsake key. Legacy rows and direct fixtures receive the default name.
-- `PetMemory` stores the shared scrapbook timeline; `eventKey` is the
-- idempotency key and nothing here pays XP or gates content.

-- AlterTable
ALTER TABLE "Pet" ADD COLUMN "name" TEXT NOT NULL DEFAULT 'همراه';
ALTER TABLE "Pet" ADD COLUMN "adoptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Pet" ADD COLUMN "accessoryKey" TEXT;

-- CreateEnum
CREATE TYPE "PetMemoryKind" AS ENUM ('ADOPTION', 'LESSON', 'QUEST', 'REVIEW', 'CASE_CLOSED', 'STAGE');

-- CreateTable
CREATE TABLE "PetMemory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "kind" "PetMemoryKind" NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PetMemory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PetMemory_eventKey_key" ON "PetMemory"("eventKey");

-- CreateIndex
CREATE INDEX "PetMemory_userId_occurredAt_idx" ON "PetMemory"("userId", "occurredAt");

-- AddForeignKey
ALTER TABLE "PetMemory" ADD CONSTRAINT "PetMemory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
