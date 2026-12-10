-- S3-G: store qualitative feedback for short-answer questions.
ALTER TABLE "AttemptAnswer" ADD COLUMN "feedback" JSONB;
