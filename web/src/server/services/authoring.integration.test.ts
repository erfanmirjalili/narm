import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getCourseDetail, listPublishedCourses } from "@/server/db/courses";
import {
  addLesson,
  addQuestion,
  approveCourse,
  AuthoringError,
  createCourse,
  generateDraftQuestions,
  rejectCourse,
  saveDraftQuestions,
  submitForReview,
  unpublishCourse,
  updateCourse,
} from "./authoring";

/**
 * Integration tests for the authoring/moderation workflow. They exercise the
 * real PostgreSQL rows: status transitions, audit rows, learner invisibility
 * and the teacher-confirmed AI draft.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const actors = {
  teacher: { id: "", role: "TEACHER" as const },
  otherTeacher: { id: "", role: "TEACHER" as const },
  admin: { id: "", role: "ADMIN" as const },
  learner: { id: "", role: "LEARNER" as const },
};

const ids = { firstCourse: "", secondCourse: "", thirdCourse: "", thirdLesson: "" };

function courseSlug(name: string) {
  return `e2e-authoring-${name}-${suffix}`;
}

async function createDraft(name: string) {
  return createCourse(actors.teacher, {
    title: `دورهٔ ${name}`,
    slug: courseSlug(name),
    description: "دورهٔ آزمایشی",
  });
}

async function addReadyLesson(courseId: string, name: string) {
  const lesson = await addLesson(actors.teacher, courseId, {
    title: `درس ${name}`,
    slug: `lesson-${name}`,
    content: "محتوای کافی برای این درس آزمایشی.",
    xpReward: "10",
  });
  await addQuestion(actors.teacher, lesson.id, {
    type: "SINGLE_CHOICE",
    prompt: "کدام گزینه درست است؟",
    options: [{ text: "درست" }, { text: "نادرست" }],
    correctIndex: 1,
  });
  return lesson;
}

describe.skipIf(!hasDatabase)("authoring workflow (integration)", () => {
  beforeAll(async () => {
    const [teacher, otherTeacher, admin, learner] = await Promise.all([
      prisma.user.create({
        data: { email: `author-${suffix}@narm.test`, name: "Teacher", role: "TEACHER" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `other-${suffix}@narm.test`, name: "Other", role: "TEACHER" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `admin-${suffix}@narm.test`, name: "Admin", role: "ADMIN" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `learner-${suffix}@narm.test`, name: "Learner", role: "LEARNER" },
        select: { id: true },
      }),
    ]);

    actors.teacher.id = teacher.id;
    actors.otherTeacher.id = otherTeacher.id;
    actors.admin.id = admin.id;
    actors.learner.id = learner.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.course.deleteMany({
      where: { slug: { contains: suffix } },
    });
    await prisma.user.deleteMany({
      where: { email: { contains: suffix } },
    });
    await prisma.aiQuizGeneration.deleteMany({
      where: { lessonSlug: { contains: suffix } },
    });
    await prisma.$disconnect();
  });

  it("creates a draft owned by the teacher and hides it from learners", async () => {
    const course = await createDraft("first");
    ids.firstCourse = course.id;

    const row = await prisma.course.findUniqueOrThrow({
      where: { id: course.id },
      select: { status: true, authorId: true },
    });
    expect(row.status).toBe("DRAFT");
    expect(row.authorId).toBe(actors.teacher.id);

    expect(await getCourseDetail(course.slug, actors.learner.id)).toBeNull();
    const published = await listPublishedCourses(actors.learner.id);
    expect(published.map((item) => item.slug)).not.toContain(course.slug);

    const audit = await prisma.auditLog.findFirst({
      where: { targetId: course.id, action: "COURSE_CREATED" },
    });
    expect(audit?.actorId).toBe(actors.teacher.id);
  });

  it("runs the full draft → review → publish → unpublish path", async () => {
    await addReadyLesson(ids.firstCourse, "first");

    await submitForReview(actors.teacher, ids.firstCourse);
    expect(
      await prisma.course.findUniqueOrThrow({
        where: { id: ids.firstCourse },
        select: { status: true },
      }),
    ).toEqual({ status: "PENDING_REVIEW" });

    // Content is frozen during review.
    await expect(
      updateCourse(actors.teacher, ids.firstCourse, {
        title: "عنوان عوض‌شده",
        description: "x",
      }),
    ).rejects.toMatchObject({ code: "transition" });

    await approveCourse(actors.admin, ids.firstCourse);

    const live = await prisma.course.findUniqueOrThrow({
      where: { id: ids.firstCourse },
      select: { status: true, reviewedById: true, reviewedAt: true },
    });
    expect(live.status).toBe("PUBLISHED");
    expect(live.reviewedById).toBe(actors.admin.id);
    expect(live.reviewedAt).not.toBeNull();

    const detail = await getCourseDetail(
      (await prisma.course.findUniqueOrThrow({
        where: { id: ids.firstCourse },
        select: { slug: true },
      })).slug,
      actors.learner.id,
    );
    expect(detail).not.toBeNull();
    expect(detail!.lessons).toHaveLength(1);

    await unpublishCourse(actors.admin, ids.firstCourse);
    expect(
      await prisma.course.findUniqueOrThrow({
        where: { id: ids.firstCourse },
        select: { status: true },
      }),
    ).toEqual({ status: "UNPUBLISHED" });

    const actions = await prisma.auditLog.findMany({
      where: { targetId: ids.firstCourse },
      select: { action: true },
    });
    expect(actions.map((entry) => entry.action)).toEqual(
      expect.arrayContaining([
        "COURSE_SUBMITTED",
        "COURSE_APPROVED",
        "COURSE_UNPUBLISHED",
      ]),
    );
  });

  it("blocks submission without any lesson or question", async () => {
    const course = await createDraft("empty");
    await expect(
      submitForReview(actors.teacher, course.id),
    ).rejects.toMatchObject({ code: "invalid" });

    await prisma.course.delete({ where: { id: course.id } });
  });

  it("rejects back to draft with a note and allows resubmission", async () => {
    const course = await createDraft("second");
    ids.secondCourse = course.id;
    await addReadyLesson(course.id, "second");
    await submitForReview(actors.teacher, course.id);

    await expect(
      rejectCourse(actors.admin, { courseId: course.id, note: "" }),
    ).rejects.toMatchObject({ code: "invalid" });

    await rejectCourse(actors.admin, {
      courseId: course.id,
      note: "توضیح درس کافی نیست.",
    });

    const row = await prisma.course.findUniqueOrThrow({
      where: { id: course.id },
      select: { status: true, reviewNote: true },
    });
    expect(row).toEqual({
      status: "DRAFT",
      reviewNote: "توضیح درس کافی نیست.",
    });

    await submitForReview(actors.teacher, course.id);
    expect(
      await prisma.course.findUniqueOrThrow({
        where: { id: course.id },
        select: { status: true },
      }),
    ).toEqual({ status: "PENDING_REVIEW" });
  });

  it("enforces ownership for teachers while admins may edit", async () => {
    const course = await createDraft("ownership");

    await expect(
      updateCourse(actors.otherTeacher, course.id, { title: "دزدی", description: "" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    await expect(
      updateCourse(actors.learner, course.id, { title: "یادگیرنده", description: "" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    await updateCourse(actors.admin, course.id, {
      title: "عنوان اصلاح‌شده",
      description: "ادمین اجازه دارد.",
    });
    expect(
      await prisma.course.findUniqueOrThrow({
        where: { id: course.id },
        select: { title: true },
      }),
    ).toEqual({ title: "عنوان اصلاح‌شده" });
  });

  it("generates an AI proposal without writing and saves only on confirmation", async () => {
    const course = await createDraft("third");
    ids.thirdCourse = course.id;
    const lesson = await addLesson(actors.teacher, course.id, {
      title: "درس پیش‌نویس",
      slug: "lesson-draft",
      content: "کش کردن داده‌ها تأخیر را کم می‌کند و بار دیتابیس را پایین می‌آورد.",
      xpReward: "10",
    });
    ids.thirdLesson = lesson.id;

    const proposal = await generateDraftQuestions(actors.teacher, lesson.id);
    expect(proposal.questions.length).toBeGreaterThan(0);
    expect(proposal.provider).toBe("mock");
    expect(
      await prisma.question.count({ where: { lessonId: lesson.id } }),
    ).toBe(0);

    const saved = await saveDraftQuestions(
      actors.teacher,
      lesson.id,
      proposal.questions,
    );
    expect(saved.saved).toBe(proposal.questions.length);
    expect(await prisma.question.count({ where: { lessonId: lesson.id } })).toBe(
      proposal.questions.length,
    );

    const row = await prisma.course.findUniqueOrThrow({
      where: { id: course.id },
      select: { status: true },
    });
    expect(row.status).toBe("DRAFT");

    await expect(
      saveDraftQuestions(actors.teacher, lesson.id, [
        {
          type: "SINGLE_CHOICE",
          prompt: "هیچ گزینهٔ درستی ندارد",
          options: [
            { text: "الف", isCorrect: false },
            { text: "ب", isCorrect: false },
          ],
        },
      ]),
    ).rejects.toBeInstanceOf(AuthoringError);
  });
});
