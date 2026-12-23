-- Opt-in streak reminder preferences and delivery bookkeeping. Additive only:
-- existing settings rows default to reminders off (no emails without opt-in).

ALTER TABLE "UserSetting"
    ADD COLUMN "studyReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "studyReminderHour" INTEGER NOT NULL DEFAULT 20,
    ADD COLUMN "lastReminderSentOn" DATE,
    ADD COLUMN "reminderUnsubscribeToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "UserSetting_reminderUnsubscribeToken_key" ON "UserSetting"("reminderUnsubscribeToken");
