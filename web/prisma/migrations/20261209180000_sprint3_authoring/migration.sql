-- S3-E: course authoring/moderation workflow + audit trail.
CREATE TYPE "CourseStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'REJECTED');
CREATE TYPE "AuditAction" AS ENUM ('COURSE_CREATED', 'COURSE_UPDATED', 'COURSE_SUBMITTED', 'COURSE_APPROVED', 'COURSE_REJECTED', 'COURSE_UNPUBLISHED', 'AI_DRAFT_CREATED');

ALTER TABLE "Course"
    ADD COLUMN "status" "CourseStatus" NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN "authorId" TEXT,
    ADD COLUMN "reviewNote" TEXT,
    ADD COLUMN "reviewedById" TEXT,
    ADD COLUMN "reviewedAt" TIMESTAMP(3);

-- Existing published rows keep their visibility through the new source of truth.
UPDATE "Course" SET "status" = 'PUBLISHED' WHERE "published" = true;

ALTER TABLE "Course" DROP COLUMN "published";

CREATE INDEX "Course_status_idx" ON "Course"("status");
CREATE INDEX "Course_authorId_idx" ON "Course"("authorId");

ALTER TABLE "Course" ADD CONSTRAINT "Course_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Course" ADD CONSTRAINT "Course_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
