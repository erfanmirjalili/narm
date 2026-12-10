/**
 * Daily quest planning and progress rules.
 *
 * Quests are deterministic: the planner reads the learner's recent mistakes
 * and picks three slots (focus / practice / variety) with fixed rewards. No
 * AI, no cron and no per-user configuration — reopening the dashboard on the
 * same local day must always plan the same set, which is what lets the
 * database `(userId, day, code)` key be the idempotency guard.
 *
 * See docs/sprint-3.md §3.2 and ADR-020.
 */

export const QUEST_SLOTS = ["focus", "practice", "variety"] as const;
export type QuestSlot = (typeof QUEST_SLOTS)[number];

/** Reward per slot, hardest first. */
export const QUEST_REWARDS: Record<QuestSlot, number> = {
  focus: 50,
  practice: 30,
  variety: 20,
};

export type QuestKind = "LESSON_CORRECT" | "ANY_CORRECT" | "COMPLETE_LESSON";

/**
 * "Weak topic" rule (finalized in ADR-020): a lesson is weak when at least 3 of
 * its answers fall inside the last 14 days and fewer than half of its 5 most
 * recent answers were correct. The dashboard (S3-C) reuses the same rule.
 */
export const WEAK_TOPIC_RULE = {
  windowDays: 14,
  minAnswers: 3,
  recentWindow: 5,
  accuracyThreshold: 0.5,
} as const;

export type AnswerHistoryRow = {
  lessonId: string;
  lessonTitle: string;
  isCorrect: boolean;
  answeredAt: Date;
};

export type WeakLesson = {
  lessonId: string;
  title: string;
  /** Correct answers divided by answers in the recent window (0–1). */
  accuracy: number;
  /** Number of answers considered (capped at the recent window). */
  answers: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Ranks the learner's weak lessons. Rows are grouped by lesson, only answers
 * inside the 14-day window are counted, and only the most recent 5 answers of
 * each lesson decide the accuracy. Sorted weakest-first (accuracy, then more
 * evidence, then id for determinism).
 */
export function selectWeakLessons(
  rows: readonly AnswerHistoryRow[],
  now: Date,
): WeakLesson[] {
  const cutoff = now.getTime() - WEAK_TOPIC_RULE.windowDays * DAY_MS;

  const byLesson = new Map<
    string,
    { title: string; answers: { isCorrect: boolean; answeredAt: Date }[] }
  >();

  for (const row of rows) {
    if (row.answeredAt.getTime() < cutoff) continue;
    const bucket = byLesson.get(row.lessonId) ?? {
      title: row.lessonTitle,
      answers: [],
    };
    bucket.answers.push({ isCorrect: row.isCorrect, answeredAt: row.answeredAt });
    byLesson.set(row.lessonId, bucket);
  }

  const weak: WeakLesson[] = [];

  for (const [lessonId, bucket] of byLesson) {
    if (bucket.answers.length < WEAK_TOPIC_RULE.minAnswers) continue;

    const recent = bucket.answers
      .slice()
      .sort((a, b) => b.answeredAt.getTime() - a.answeredAt.getTime())
      .slice(0, WEAK_TOPIC_RULE.recentWindow);

    const correct = recent.filter((answer) => answer.isCorrect).length;
    const accuracy = correct / recent.length;

    if (accuracy < WEAK_TOPIC_RULE.accuracyThreshold) {
      weak.push({
        lessonId,
        title: bucket.title,
        accuracy,
        answers: recent.length,
      });
    }
  }

  return weak.sort(
    (a, b) =>
      a.accuracy - b.accuracy ||
      b.answers - a.answers ||
      a.lessonId.localeCompare(b.lessonId),
  );
}

export type PlannedQuest = {
  code: QuestSlot;
  kind: QuestKind;
  title: string;
  description: string;
  lessonId: string | null;
  target: number;
  rewardXp: number;
};

function lessonCorrectQuest(
  slot: QuestSlot,
  lesson: WeakLesson,
  target: number,
  copy: { title: string; description: string },
): PlannedQuest {
  return {
    code: slot,
    kind: "LESSON_CORRECT",
    title: copy.title.replace("{lesson}", lesson.title),
    description: copy.description
      .replace("{lesson}", lesson.title)
      .replace("{target}", String(target)),
    lessonId: lesson.lessonId,
    target,
    rewardXp: QUEST_REWARDS[slot],
  };
}

/**
 * The three daily quests.
 *
 * - focus (50 XP): five correct answers in the weakest lesson, or five correct
 *   answers anywhere when the learner has no weak data yet.
 * - practice (30 XP): three correct answers in the second weak lesson, or one
 *   finished lesson when there is no second weak topic.
 * - variety (20 XP): always a different activity type than practice, so the
 *   day never contains three copies of the same task.
 */
export function planDailyQuests(input: {
  weakLessons: readonly WeakLesson[];
}): PlannedQuest[] {
  const [first, second] = input.weakLessons;

  const focus: PlannedQuest = first
    ? lessonCorrectQuest("focus", first, 5, {
        title: "تمرین هدفمند: {lesson}",
        description: "در درس «{lesson}» {target} پاسخ درست بده؛ نقطه‌ضعف همین‌جاست.",
      })
    : {
        code: "focus",
        kind: "ANY_CORRECT",
        title: "پنج پاسخ درست",
        description: "امروز در هر درسی ۵ پاسخ درست بده تا مسیرت گرم بماند.",
        lessonId: null,
        target: 5,
        rewardXp: QUEST_REWARDS.focus,
      };

  const practice: PlannedQuest = second
    ? lessonCorrectQuest("practice", second, 3, {
        title: "مرور کوتاه: {lesson}",
        description: "در درس «{lesson}» {target} پاسخ درست بده؛ سبک‌تر از کوئست اول.",
      })
    : {
        code: "practice",
        kind: "COMPLETE_LESSON",
        title: "یک درس را تمام کن",
        description: "یک کوییز را تا آخر بفرست؛ درست یا غلط، تمام‌کردنش حساب است.",
        lessonId: null,
        target: 1,
        rewardXp: QUEST_REWARDS.practice,
      };

  const variety: PlannedQuest =
    practice.kind === "COMPLETE_LESSON"
      ? {
          code: "variety",
          kind: "ANY_CORRECT",
          title: "سه پاسخ درست",
          description: "سه پاسخ درست در هر درسی کافی است تا این کوئست انجام شود.",
          lessonId: null,
          target: 3,
          rewardXp: QUEST_REWARDS.variety,
        }
      : {
          code: "variety",
          kind: "COMPLETE_LESSON",
          title: "گرم‌کردن روزانه",
          description: "یک کوییز را تمام کن تا روزت در استریک ثبت شود.",
          lessonId: null,
          target: 1,
          rewardXp: QUEST_REWARDS.variety,
        };

  return [focus, practice, variety];
}

/** What one submitted attempt contributes to a quest's progress. */
export type QuestAttempt = {
  lessonId: string;
  correctAnswers: number;
  /** True when the attempt was submitted to completion (always true today). */
  finished: boolean;
};

/** Progress gained by `attempt` for `quest`. Never negative. */
export function questProgressGain(
  quest: { kind: QuestKind; lessonId: string | null },
  attempt: QuestAttempt,
): number {
  switch (quest.kind) {
    case "LESSON_CORRECT":
      return quest.lessonId === attempt.lessonId
        ? Math.max(0, attempt.correctAnswers)
        : 0;
    case "ANY_CORRECT":
      return Math.max(0, attempt.correctAnswers);
    case "COMPLETE_LESSON":
      return attempt.finished ? 1 : 0;
  }
}
