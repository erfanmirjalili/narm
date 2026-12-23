-- Weekly tiered leagues. Additive only: no existing data changes.
-- Learners opt in per Saturday–Friday week (Asia/Tehran) and join a group of
-- up to 20 learners in the tier derived from their level. Deleting a user or
-- group cascades its memberships; leaving deletes only the membership row.

-- CreateEnum
CREATE TYPE "LeagueTier" AS ENUM ('BRONZE', 'SILVER', 'GOLD');

-- CreateTable
CREATE TABLE "LeagueGroup" (
    "id" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "tier" "LeagueTier" NOT NULL,
    "groupNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeagueGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueMembership" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "tier" "LeagueTier" NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeagueMembership_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeagueGroup_weekStart_tier_idx" ON "LeagueGroup"("weekStart", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueGroup_weekStart_tier_groupNumber_key" ON "LeagueGroup"("weekStart", "tier", "groupNumber");

-- CreateIndex
CREATE INDEX "LeagueMembership_groupId_idx" ON "LeagueMembership"("groupId");

-- CreateIndex
CREATE INDEX "LeagueMembership_weekStart_tier_idx" ON "LeagueMembership"("weekStart", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueMembership_userId_weekStart_key" ON "LeagueMembership"("userId", "weekStart");

-- AddForeignKey
ALTER TABLE "LeagueMembership" ADD CONSTRAINT "LeagueMembership_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "LeagueGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueMembership" ADD CONSTRAINT "LeagueMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
