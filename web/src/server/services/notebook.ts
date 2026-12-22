import "server-only";
import { prisma } from "@/lib/prisma";
import {
  buildErrorLedger,
  describeErrorLedger,
  personalRuleSchema,
  summarizeErrorLedger,
  type ErrorLedgerEntry,
  type ErrorLedgerSummary,
} from "@/domain/learning/notebook";

export class NotebookError extends Error {
  constructor(
    readonly code: "invalid" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "NotebookError";
  }
}

export type NotebookEntry = ErrorLedgerEntry & {
  prompt: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  lessonSlug: string | null;
  courseSlug: string | null;
  courseTitle: string | null;
};

export type NotebookData = {
  entries: NotebookEntry[];
  summary: ErrorLedgerSummary;
  description: string;
};

/**
 * Read-only error ledger built from the learner's persisted answer history plus
 * any personal rules they wrote. Nothing here changes XP, scoring or access.
 */
export async function getNotebook(userId: string): Promise<NotebookData> {
  const [answers, rules] = await Promise.all([
    prisma.attemptAnswer.findMany({
      where: {
        attempt: { userId, completedAt: { not: null } },
      },
      orderBy: { attempt: { createdAt: "asc" } },
      select: {
        questionId: true,
        isCorrect: true,
        attempt: { select: { createdAt: true } },
      },
    }),
    prisma.personalRule.findMany({
      where: { userId },
      select: { questionId: true, text: true, updatedAt: true },
    }),
  ]);

  const ledger = buildErrorLedger(
    answers.map((answer) => ({
      questionId: answer.questionId,
      isCorrect: answer.isCorrect,
      answeredAt: answer.attempt.createdAt,
    })),
    rules,
  );

  const questionIds = ledger.map((entry) => entry.questionId);
  const questions =
    questionIds.length === 0
      ? []
      : await prisma.question.findMany({
          where: { id: { in: questionIds } },
          select: {
            id: true,
            prompt: true,
            lessonId: true,
            lesson: {
              select: {
                title: true,
                slug: true,
                course: { select: { slug: true, title: true } },
              },
            },
          },
        });
  const questionById = new Map(questions.map((question) => [question.id, question]));

  const entries: NotebookEntry[] = ledger.map((entry) => {
    const question = questionById.get(entry.questionId);
    return {
      ...entry,
      prompt: question?.prompt ?? null,
      lessonId: question?.lessonId ?? null,
      lessonTitle: question?.lesson.title ?? null,
      lessonSlug: question?.lesson.slug ?? null,
      courseSlug: question?.lesson.course.slug ?? null,
      courseTitle: question?.lesson.course.title ?? null,
    };
  });

  const summary = summarizeErrorLedger(entries);
  return { entries, summary, description: describeErrorLedger(summary) };
}

export type SavedPersonalRule = {
  questionId: string;
  text: string;
  updatedAt: Date;
  created: boolean;
};

/**
 * Creates or replaces the one personal rule for a question. The question must
 * belong to a published lesson, and the text is validated by the shared schema.
 */
export async function savePersonalRule(
  userId: string,
  questionId: string,
  rawText: string,
): Promise<SavedPersonalRule> {
  const parsed = personalRuleSchema.safeParse({ text: rawText });
  if (!parsed.success) {
    throw new NotebookError(
      "invalid",
      parsed.error.issues[0]?.message ?? "قانون شخصی معتبر نیست.",
    );
  }

  const id = questionId.trim();
  if (id.length === 0 || id.length > 64) {
    throw new NotebookError("invalid", "سؤال انتخاب‌شده معتبر نیست.");
  }

  const question = await prisma.question.findFirst({
    where: { id, lesson: { course: { status: "PUBLISHED" } } },
    select: { id: true, lessonId: true },
  });
  if (!question) {
    throw new NotebookError("not_found", "این سؤال پیدا نشد.");
  }

  const existing = await prisma.personalRule.findUnique({
    where: { userId_questionId: { userId, questionId: question.id } },
    select: { id: true },
  });

  const rule = await prisma.personalRule.upsert({
    where: { userId_questionId: { userId, questionId: question.id } },
    create: {
      userId,
      lessonId: question.lessonId,
      questionId: question.id,
      text: parsed.data.text,
    },
    update: { text: parsed.data.text },
    select: { questionId: true, text: true, updatedAt: true },
  });

  return { ...rule, created: existing === null };
}
