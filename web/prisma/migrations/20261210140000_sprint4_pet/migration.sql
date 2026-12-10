-- CreateEnum
CREATE TYPE "PetSpecies" AS ENUM ('DOG', 'CAT', 'CRAB');

-- CreateEnum
CREATE TYPE "PetStage" AS ENUM ('BABY', 'SMALL', 'TEEN', 'ADULT', 'MASTER');

-- CreateEnum
CREATE TYPE "PetEvent" AS ENUM ('GREETING', 'CARE', 'LESSON_COMPLETED', 'QUEST_COMPLETED');

-- CreateTable
CREATE TABLE "Pet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "species" "PetSpecies" NOT NULL DEFAULT 'DOG',
    "careBonus" INTEGER NOT NULL DEFAULT 0,
    "lastBubbleAt" TIMESTAMP(3),
    "lastReactionCode" TEXT,
    "lastInteractionAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetReaction" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "species" "PetSpecies" NOT NULL,
    "stage" "PetStage" NOT NULL,
    "event" "PetEvent" NOT NULL,
    "text" TEXT NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PetReaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pet_userId_key" ON "Pet"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PetReaction_code_key" ON "PetReaction"("code");

-- CreateIndex
CREATE INDEX "PetReaction_species_stage_event_weight_idx" ON "PetReaction"("species", "stage", "event", "weight");

-- AddForeignKey
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

