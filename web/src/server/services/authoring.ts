import "server-only";
import { Prisma, type AuditAction, type Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateAndCacheQuiz } from "@/server/ai/quiz-generator";
import { canSubmit, isEditable, nextStatus } from "@/domain/authoring/course-workflow";
import {
  aiDraftQuestionsSchema,
  courseInputSchema,
  courseUpdateSchema,
  lessonInputSchema,
  moderationDecisionSchema,
  normaliseQuestion,
  questionInputSchema,
  reviewNoteSchema,
  type AiDraftQuestion,
} from "@/domain/authoring/validation";

export class AuthoringError extends Error {
  constructor(
    readonly code:
      | "not_found"
      | "forbidden"
      | "invalid"
      | "conflict"
      | "transition",
    message: string,
  ) {
    super(message);
    this.name = "AuthoringError";
  }
}

export type AuthoringActor = { id: string; role: Role };

function firstIssue(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "ورودی معتبر نیست.";
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

type Tx = Prisma.TransactionClient;

async function audit(
  tx: Tx,
  input: {
    actorId: string;
    action: AuditAction;
    targetType: string;
    targetId: string;
    meta?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      meta: input.meta,
    },
  });
}

async function loadCourseForActor(
  { courseId, slug }: { courseId?: string; slug?: string },
  actor: AuthoringActor,
) {
  const course = await prisma.course.findUnique({
    where: courseId ? { id: courseId } : { slug: slug! },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      status: true,
      authorId: true,
      reviewNote: true,
    },
  });

  if (!course) {
    throw new AuthoringError("not_found", "این دوره پیدا نشد.");
  }

  if (actor.role !== "ADMIN" && course.authorId !== actor.id) {
    throw new AuthoringError("forbidden", "این دوره متعلق به تو نیست.");
  }

  return course;
}

/** A teacher (or admin) creates a new draft course owned by themselves. */
export async function createCourse(actor: AuthoringActor, rawInput: unknown) {
  const parsed = courseInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const course = await tx.course.create({
        data: {
          slug: parsed.data.slug,
          title: parsed.data.title,
          description: parsed.data.description,
          status: "DRAFT",
          authorId: actor.id,
        },
        select: { id: true, slug: true },
      });

      await audit(tx, {
        actorId: actor.id,
        action: "COURSE_CREATED",
        targetType: "Course",
        targetId: course.id,
        meta: { slug: course.slug },
      });

      return course;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthoringError("conflict", "این شناسهٔ کوتاه قبلاً استفاده شده است.");
    }
    throw error;
  }
}

export async function updateCourse(
  actor: AuthoringActor,
  courseId: string,
  rawInput: unknown,
) {
  const course = await loadCourseForActor({ courseId }, actor);
  if (!isEditable(course.status)) {
    throw new AuthoringError(
      "transition",
      "فقط پیش‌نویس، دورهٔ ردشده یا لغوشده قابل ویرایش است.",
    );
  }

  const parsed = courseUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  await prisma.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: courseId },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
      },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_UPDATED",
      targetType: "Course",
      targetId: courseId,
    });
  });
}

export async function addLesson(
  actor: AuthoringActor,
  courseId: string,
  rawInput: unknown,
) {
  const course = await loadCourseForActor({ courseId }, actor);
  if (!isEditable(course.status)) {
    throw new AuthoringError(
      "transition",
      "فقط پیش‌نویس، دورهٔ ردشده یا لغوشده قابل ویرایش است.",
    );
  }

  const parsed = lessonInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const last = await tx.lesson.aggregate({
        where: { courseId },
        _max: { order: true },
      });

      const lesson = await tx.lesson.create({
        data: {
          courseId,
          slug: parsed.data.slug,
          title: parsed.data.title,
          content: parsed.data.content,
          xpReward: parsed.data.xpReward,
          order: (last._max.order ?? 0) + 1,
        },
        select: { id: true, slug: true },
      });

      await audit(tx, {
        actorId: actor.id,
        action: "COURSE_UPDATED",
        targetType: "Course",
        targetId: courseId,
        meta: { lessonSlug: lesson.slug },
      });

      return lesson;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthoringError("conflict", "این شناسهٔ درس در دوره تکراری است.");
    }
    throw error;
  }
}

async function loadLessonForActor(lessonId: string, actor: AuthoringActor) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      slug: true,
      title: true,
      content: true,
      courseId: true,
      course: { select: { authorId: true, status: true } },
    },
  });

  if (!lesson) {
    throw new AuthoringError("not_found", "این درس پیدا نشد.");
  }

  if (actor.role !== "ADMIN" && lesson.course.authorId !== actor.id) {
    throw new AuthoringError("forbidden", "این درس متعلق به تو نیست.");
  }

  if (!isEditable(lesson.course.status)) {
    throw new AuthoringError(
      "transition",
      "فقط پیش‌نویس، دورهٔ ردشده یا لغوشده قابل ویرایش است.",
    );
  }

  return lesson;
}

export async function addQuestion(
  actor: AuthoringActor,
  lessonId: string,
  rawInput: unknown,
) {
  const lesson = await loadLessonForActor(lessonId, actor);

  const parsed = questionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  const question = normaliseQuestion(parsed.data);

  return prisma.$transaction(async (tx) => {
    const last = await tx.question.aggregate({
      where: { lessonId, variant: 1 },
      _max: { order: true },
    });

    const created = await tx.question.create({
      data: {
        lessonId,
        type: question.type,
        prompt: question.prompt,
        explanation: question.explanation,
        acceptedAnswers: question.acceptedAnswers,
        keyConcepts: question.keyConcepts,
        variant: 1,
        order: (last._max.order ?? 0) + 1,
        options: { create: question.options },
      },
      select: { id: true },
    });

    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_UPDATED",
      targetType: "Course",
      targetId: lesson.courseId,
      meta: { lessonSlug: lesson.slug, questionId: created.id },
    });

    return created;
  });
}

export async function submitForReview(actor: AuthoringActor, courseId: string) {
  const course = await loadCourseForActor({ courseId }, actor);

  const target = nextStatus(course.status, "submit");
  if (!target || !canSubmit(course.status)) {
    throw new AuthoringError(
      "transition",
      "این دوره در وضعیتی نیست که بتوان برای بازبینی فرستاد.",
    );
  }

  const [lessonCount, questionCount] = await Promise.all([
    prisma.lesson.count({ where: { courseId } }),
    prisma.question.count({ where: { lesson: { courseId } } }),
  ]);

  if (lessonCount === 0 || questionCount === 0) {
    throw new AuthoringError(
      "invalid",
      "برای ارسال به بازبینی، حداقل یک درس با یک سؤال لازم است.",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: courseId },
      data: { status: target },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_SUBMITTED",
      targetType: "Course",
      targetId: courseId,
      meta: { from: course.status },
    });
  });
}

async function loadCourseForModeration(courseId: string) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, status: true, title: true },
  });

  if (!course) {
    throw new AuthoringError("not_found", "این دوره پیدا نشد.");
  }

  return course;
}

export async function approveCourse(actor: AuthoringActor, courseId: string) {
  const course = await loadCourseForModeration(courseId);
  const target = nextStatus(course.status, "approve");
  if (!target) {
    throw new AuthoringError("transition", "فقط دورهٔ در انتظار بازبینی تأیید می‌شود.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: courseId },
      data: {
        status: target,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewNote: null,
      },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_APPROVED",
      targetType: "Course",
      targetId: courseId,
    });
  });
}

export async function rejectCourse(
  actor: AuthoringActor,
  rawInput: unknown,
) {
  const parsed = moderationDecisionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  const note = reviewNoteSchema.safeParse(parsed.data.note ?? "");
  if (!note.success) {
    throw new AuthoringError("invalid", firstIssue(note.error));
  }

  const course = await loadCourseForModeration(parsed.data.courseId);
  const target = nextStatus(course.status, "reject");
  if (!target) {
    throw new AuthoringError("transition", "فقط دورهٔ در انتظار بازبینی رد می‌شود.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: course.id },
      data: {
        status: target,
        reviewNote: note.data,
        reviewedById: actor.id,
        reviewedAt: new Date(),
      },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_REJECTED",
      targetType: "Course",
      targetId: course.id,
      meta: { note: note.data },
    });
  });
}

export async function unpublishCourse(actor: AuthoringActor, courseId: string) {
  const course = await loadCourseForModeration(courseId);
  const target = nextStatus(course.status, "unpublish");
  if (!target) {
    throw new AuthoringError("transition", "فقط دورهٔ منتشرشده لغو انتشار می‌شود.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: courseId },
      data: { status: target, reviewedById: actor.id, reviewedAt: new Date() },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "COURSE_UNPUBLISHED",
      targetType: "Course",
      targetId: courseId,
    });
  });
}

export async function listTeacherCourses(actor: AuthoringActor) {
  return prisma.course.findMany({
    where: actor.role === "ADMIN" ? {} : { authorId: actor.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      reviewNote: true,
      updatedAt: true,
      lessons: { select: { id: true } },
    },
  });
}

export async function getTeacherCourse(slug: string, actor: AuthoringActor) {
  const course = await loadCourseForActor({ slug }, actor);

  return prisma.course.findUniqueOrThrow({
    where: { id: course.id },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      status: true,
      reviewNote: true,
      lessons: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          content: true,
          order: true,
          xpReward: true,
          questions: {
            orderBy: [{ variant: "asc" }, { order: "asc" }],
            select: {
              id: true,
              type: true,
              prompt: true,
              explanation: true,
              order: true,
              variant: true,
              acceptedAnswers: true,
              keyConcepts: true,
              options: {
                orderBy: { order: "asc" },
                select: { id: true, text: true, isCorrect: true },
              },
            },
          },
        },
      },
    },
  });
}

export async function getModerationQueue() {
  const [pending, published] = await Promise.all([
    prisma.course.findMany({
      where: { status: "PENDING_REVIEW" },
      orderBy: { updatedAt: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        updatedAt: true,
        author: { select: { name: true, email: true } },
        lessons: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            title: true,
            questions: { select: { id: true } },
          },
        },
      },
    }),
    prisma.course.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        updatedAt: true,
        author: { select: { name: true, email: true } },
      },
    }),
  ]);

  return { pending, published };
}

export async function listAuditLog(limit = 20) {
  return prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      action: true,
      targetType: true,
      targetId: true,
      createdAt: true,
      actor: { select: { name: true, email: true } },
    },
  });
}

/** Generates an AI quiz proposal; nothing is written to Course/Lesson. */
export async function generateDraftQuestions(
  actor: AuthoringActor,
  lessonId: string,
): Promise<{
  questions: AiDraftQuestion[];
  cached: boolean;
  provider: string;
  model: string;
}> {
  const lesson = await loadLessonForActor(lessonId, actor);

  if (lesson.content.trim().length < 10) {
    throw new AuthoringError("invalid", "متن درس برای ساخت پیش‌نویس کوتاه است.");
  }

  const generated = await generateAndCacheQuiz({
    lessonSlug: `${lesson.slug}-${lesson.id.slice(-6)}`,
    lessonTitle: lesson.title,
    lessonContent: lesson.content,
    variants: 1,
    questionsPerVariant: 2,
  });

  const questions: AiDraftQuestion[] = generated.quiz.variants[0].questions.map(
    (question) => ({
      type: question.type,
      prompt: question.prompt,
      explanation: question.explanation ?? "",
      options: question.options.map((option) => ({
        text: option.text,
        isCorrect: option.isCorrect,
      })),
    }),
  );

  const validated = aiDraftQuestionsSchema.safeParse(questions);
  if (!validated.success) {
    throw new AuthoringError("invalid", firstIssue(validated.error));
  }

  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "AI_DRAFT_CREATED",
      targetType: "Lesson",
      targetId: lesson.id,
      meta: { provider: generated.provider, model: generated.model },
    },
  });

  return {
    questions: validated.data,
    cached: generated.cached,
    provider: generated.provider,
    model: generated.model,
  };
}

/** Persists a teacher-confirmed AI proposal into the still unpublished draft. */
export async function saveDraftQuestions(
  actor: AuthoringActor,
  lessonId: string,
  rawQuestions: unknown,
) {
  const lesson = await loadLessonForActor(lessonId, actor);

  const parsed = aiDraftQuestionsSchema.safeParse(rawQuestions);
  if (!parsed.success) {
    throw new AuthoringError("invalid", firstIssue(parsed.error));
  }

  await prisma.$transaction(async (tx) => {
    const last = await tx.question.aggregate({
      where: { lessonId, variant: 1 },
      _max: { order: true },
    });
    let order = (last._max.order ?? 0) + 1;

    for (const question of parsed.data) {
      await tx.question.create({
        data: {
          lessonId,
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation || null,
          variant: 1,
          order,
          options: {
            create: question.options.map((option, index) => ({
              text: option.text,
              isCorrect: option.isCorrect,
              order: index + 1,
            })),
          },
        },
      });
      order += 1;
    }

    await audit(tx, {
      actorId: actor.id,
      action: "AI_DRAFT_CREATED",
      targetType: "Lesson",
      targetId: lesson.id,
      meta: { saved: parsed.data.length },
    });
  });

  return { saved: parsed.data.length };
}
