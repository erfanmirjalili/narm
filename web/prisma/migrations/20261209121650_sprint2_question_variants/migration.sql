-- DropIndex
DROP INDEX "Question_lessonId_order_idx";

-- AlterTable
ALTER TABLE "LessonAttempt" ADD COLUMN     "variant" INTEGER;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "variant" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "Question_lessonId_variant_order_idx" ON "Question"("lessonId", "variant", "order");
