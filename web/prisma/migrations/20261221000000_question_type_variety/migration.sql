-- Add fill-in-the-blank question type and concept-based short-answer grading.
ALTER TYPE "QuestionType" ADD VALUE IF NOT EXISTS 'FILL_BLANK';

ALTER TABLE "Question"
ADD COLUMN "keyConcepts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
