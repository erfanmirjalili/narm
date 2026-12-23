import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getArenaScenario } from "@/domain/arena/catalog";
import { evaluateArena } from "@/domain/arena/engine";
import { studyPactPair, studyPactWeek } from "@/domain/social/study-pact";
import { getMasteryMap } from "@/server/db/mastery";
import { submitAttempt } from "./attempts";
import {
  ArenaProfileError,
  getSavedArenaProfile,
  isArenaResultSaved,
  saveArenaResult,
} from "./arena-profile";
import { getCalibrationSummary } from "./calibration";
import { getCoursePath } from "./course-path";
import {
  NotebookError,
  getNotebook,
  savePersonalRule,
} from "./notebook";
import { getPetLearningMirror } from "./pet-mirror";
import {
  StudyPactError,
  acceptStudyPact,
  getStudyPactOverview,
  setStudyPact,
} from "./study-pact";
import {
  WeeklyPlanError,
  getWeeklyPlan,
  setWeeklyPlan,
} from "./weekly-plan";

/**
 * Integration coverage for the Package B services (notebook, calibration,
 * weekly plan, opt-in Arena profile, study pacts, pet mirror and course path)
 * against the real PostgreSQL database. Every row uses an isolated suffix and
 * is removed afterwards; skipped when DATABASE_URL is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function email(key: string): string {
  return `pb-${key}-${suffix}@narm.test`;
}

const userKeys = [
  "notebook",
  "cal",
  "plan",
  "planBoundary",
  "arena",
  "arenaOther",
  "pactA",
  "pactB",
  "pactC",
  "pactPending",
  "pet",
  "petCal",
  "course",
] as const;
type UserKey = (typeof userKeys)[number];
const users = {} as Record<UserKey, string>;

const ids = {
  courseId: "",
  draftCourseId: "",
  lesson1Id: "",
  lesson2Id: "",
  draftLessonId: "",
  q1Id: "",
  q2Id: "",
  draftQId: "",
  c1Id: "",
  w1Id: "",
  c2Id: "",
  w2Id: "",
};

const courseSlug = `pb-course-${suffix}`;
const draftCourseSlug = `pb-draft-${suffix}`;
let pactPair: NonNullable<ReturnType<typeof studyPactPair>>;

async function createCompletedAttempt(input: {
  userId: string;
  lessonId: string;
  questionId: string;
  completedAt: Date | null;
  isCorrect: boolean;
  confidence?: number | null;
  key: string;
}) {
  return prisma.lessonAttempt.create({
    data: {
      userId: input.userId,
      lessonId: input.lessonId,
      idempotencyKey: input.key,
      score: input.isCorrect ? 1 : 0,
      maxScore: 1,
      completedAt: input.completedAt,
      createdAt: input.completedAt ?? new Date(),
      answers: {
        create: [
          {
            questionId: input.questionId,
            isCorrect: input.isCorrect,
            confidence: input.confidence ?? null,
          },
        ],
      },
    },
    select: { id: true },
  });
}

describe.skipIf(!hasDatabase)("Package B services (integration)", () => {
  beforeAll(async () => {
    const created = await Promise.all(
      userKeys.map(async (key) => {
        const user = await prisma.user.create({
          data: { email: email(key), name: `کاربر ${key}` },
          select: { id: true },
        });
        return [key, user.id] as const;
      }),
    );
    for (const [key, id] of created) users[key] = id;

    // Course with two lessons/questions, plus a DRAFT course for rule validation.
    const course = await prisma.course.create({
      data: {
        slug: courseSlug,
        title: "دورهٔ بستهٔ ب",
        description: "دورهٔ آزمایشی",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const lesson1 = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "lesson-one",
        title: "درس اول",
        content: "# یک",
        order: 1,
      },
      select: { id: true },
    });
    ids.lesson1Id = lesson1.id;

    const lesson2 = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "lesson-two",
        title: "درس دوم",
        content: "# دو",
        order: 2,
      },
      select: { id: true },
    });
    ids.lesson2Id = lesson2.id;

    const q1 = await prisma.question.create({
      data: {
        lessonId: lesson1.id,
        type: "SINGLE_CHOICE",
        prompt: "سؤال اول آزمایشی",
        explanation: "توضیح اول",
        order: 1,
        options: {
          create: [
            { text: "گزینهٔ درست", isCorrect: true, order: 1 },
            { text: "گزینهٔ غلط", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true, options: { select: { id: true, isCorrect: true } } },
    });
    ids.q1Id = q1.id;
    ids.c1Id = q1.options.find((option) => option.isCorrect)!.id;
    ids.w1Id = q1.options.find((option) => !option.isCorrect)!.id;

    const q2 = await prisma.question.create({
      data: {
        lessonId: lesson2.id,
        type: "SINGLE_CHOICE",
        prompt: "سؤال دوم آزمایشی",
        explanation: "توضیح دوم",
        order: 1,
        options: {
          create: [
            { text: "گزینهٔ درست دوم", isCorrect: true, order: 1 },
            { text: "گزینهٔ غلط دوم", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true, options: { select: { id: true, isCorrect: true } } },
    });
    ids.q2Id = q2.id;
    ids.c2Id = q2.options.find((option) => option.isCorrect)!.id;
    ids.w2Id = q2.options.find((option) => !option.isCorrect)!.id;

    const draftCourse = await prisma.course.create({
      data: {
        slug: draftCourseSlug,
        title: "دورهٔ پیش‌نویس",
        status: "DRAFT",
      },
      select: { id: true },
    });
    ids.draftCourseId = draftCourse.id;
    const draftLesson = await prisma.lesson.create({
      data: {
        courseId: draftCourse.id,
        slug: "draft-lesson",
        title: "درس پیش‌نویس",
        content: "# پیش‌نویس",
      },
      select: { id: true },
    });
    ids.draftLessonId = draftLesson.id;
    const draftQuestion = await prisma.question.create({
      data: {
        lessonId: draftLesson.id,
        type: "SINGLE_CHOICE",
        prompt: "سؤال پیش‌نویس",
        order: 1,
        options: { create: [{ text: "درست", isCorrect: true, order: 1 }] },
      },
      select: { id: true },
    });
    ids.draftQId = draftQuestion.id;

    // Accepted friendship between pactA and pactB.
    const pair = studyPactPair(users.pactA, users.pactB)!;
    pactPair = pair;
    await prisma.friendship.create({
      data: {
        requesterId: pair.requesterId,
        addresseeId: pair.responderId,
        pairKey: pair.pairKey,
        status: "ACCEPTED",
      },
    });
    // Pending friendship with pactPending (not yet accepted).
    const pendingPair = studyPactPair(users.pactPending, users.pactA)!;
    await prisma.friendship.create({
      data: {
        requesterId: pendingPair.requesterId,
        addresseeId: pendingPair.responderId,
        pairKey: pendingPair.pairKey,
        status: "PENDING",
      },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({
      where: { email: { contains: suffix } },
    });
    await prisma.course.deleteMany({
      where: { id: { in: [ids.courseId, ids.draftCourseId] } },
    });
    await prisma.$disconnect();
  });

  describe("error ledger and personal rules", () => {
    it("starts empty and builds an open entry from a wrong attempt", async () => {
      const initial = await getNotebook(users.notebook);
      expect(initial.entries).toEqual([]);
      expect(initial.summary).toEqual({
        total: 0,
        open: 0,
        recovered: 0,
        withRule: 0,
      });
      expect(initial.description).toContain("هنوز");

      const first = await submitAttempt({
        userId: users.notebook,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `nb-wrong-${suffix}`,
          answers: [
            {
              questionId: ids.q1Id,
              optionId: ids.w1Id,
              confidence: 1,
            },
          ],
        },
      });
      expect(first.score).toBe(0);
      expect(first.answers[0]?.confidence).toBe(1);
      expect(first.calibration.rated).toBe(1);
      expect(first.calibration.tone).toBe("insufficient");

      const notebook = await getNotebook(users.notebook);
      expect(notebook.entries).toHaveLength(1);
      expect(notebook.entries[0]).toMatchObject({
        questionId: ids.q1Id,
        status: "open",
        attempts: 1,
        wrongCount: 1,
        prompt: "سؤال اول آزمایشی",
        lessonTitle: "درس اول",
        lessonSlug: "lesson-one",
        courseSlug,
        courseTitle: "دورهٔ بستهٔ ب",
        ruleText: null,
      });
      expect(notebook.entries[0]?.lastCorrectAt).toBeNull();
      expect(notebook.summary).toEqual({
        total: 1,
        open: 1,
        recovered: 0,
        withRule: 0,
      });
      expect(notebook.description).toContain("قانون شخصی");
    });

    it("saves, normalizes, updates and validates one personal rule per question", async () => {
      const created = await savePersonalRule(
        users.notebook,
        ids.q1Id,
        "  اول   شواهد را جمع کن  ",
      );
      expect(created).toMatchObject({
        questionId: ids.q1Id,
        text: "اول شواهد را جمع کن",
        created: true,
      });

      const updated = await savePersonalRule(
        users.notebook,
        ` ${ids.q1Id} `,
        "اول شواهد را جمع کن، بعد تصمیم بگیر",
      );
      expect(updated.text).toBe("اول شواهد را جمع کن، بعد تصمیم بگیر");
      expect(updated.created).toBe(false);
      const rows = await prisma.personalRule.findMany({
        where: { userId: users.notebook },
      });
      expect(rows).toHaveLength(1);

      const notebook = await getNotebook(users.notebook);
      expect(notebook.entries[0]?.ruleText).toBe(
        "اول شواهد را جمع کن، بعد تصمیم بگیر",
      );
      expect(notebook.entries[0]?.ruleUpdatedAt).not.toBeNull();
      expect(notebook.summary.withRule).toBe(1);

      await expect(
        savePersonalRule(users.notebook, ids.q1Id, "  ab  "),
      ).rejects.toMatchObject({ code: "invalid" });
      await expect(
        savePersonalRule(users.notebook, ids.q1Id, "   "),
      ).rejects.toBeInstanceOf(NotebookError);
      await expect(
        savePersonalRule(users.notebook, "missing-question", "یک قانون معتبر"),
      ).rejects.toMatchObject({ code: "not_found" });
      await expect(
        savePersonalRule(users.notebook, ids.draftQId, "یک قانون معتبر"),
      ).rejects.toMatchObject({ code: "not_found" });
      await expect(
        savePersonalRule(users.notebook, "   ", "یک قانون معتبر"),
      ).rejects.toMatchObject({ code: "invalid" });

      // The rule stays untouched after failed saves.
      const after = await prisma.personalRule.findMany({
        where: { userId: users.notebook },
      });
      expect(after).toHaveLength(1);
      expect(after[0]?.text).toBe("اول شواهد را جمع کن، بعد تصمیم بگیر");
    });

    it("recovers the entry on a later correct answer and replays confidence", async () => {
      const key = `nb-right-${suffix}`;
      const correct = await submitAttempt({
        userId: users.notebook,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: key,
          answers: [
            {
              questionId: ids.q1Id,
              optionId: ids.c1Id,
              confidence: 3,
            },
          ],
        },
      });
      expect(correct.score).toBe(1);
      expect(correct.answers[0]?.confidence).toBe(3);
      // Per-attempt feedback only reflects this attempt's rated answers.
      expect(correct.calibration.rated).toBe(1);
      expect(correct.calibration.actualAccuracy).toBe(100);
      expect(correct.calibration.expectedAccuracy).toBe(100);

      const replay = await submitAttempt({
        userId: users.notebook,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: key,
          answers: [{ questionId: ids.q1Id, optionId: ids.c1Id }],
        },
      });
      expect(replay.duplicate).toBe(true);
      expect(replay.answers[0]?.confidence).toBe(3);
      expect(replay.calibration.rated).toBe(1);
      expect(replay.calibration.actualAccuracy).toBe(100);

      // Across history, the earlier level-1 wrong answer plus this level-3
      // correct answer is an overconfident mix (actual 50 vs expected 67).
      const global = await getCalibrationSummary(users.notebook);
      expect(global.rated).toBe(2);
      expect(global.actualAccuracy).toBe(50);
      expect(global.expectedAccuracy).toBe(67);
      expect(global.tone).toBe("overconfident");

      const notebook = await getNotebook(users.notebook);
      expect(notebook.entries).toHaveLength(1);
      expect(notebook.entries[0]).toMatchObject({
        status: "recovered",
        attempts: 2,
        wrongCount: 1,
        ruleText: "اول شواهد را جمع کن، بعد تصمیم بگیر",
      });
      expect(notebook.entries[0]?.lastCorrectAt).not.toBeNull();
      expect(notebook.summary).toEqual({
        total: 1,
        open: 0,
        recovered: 1,
        withRule: 1,
      });
    });
  });

  describe("calibration summary", () => {
    it("is insufficient before enough rated answers", async () => {
      const summary = await getCalibrationSummary(users.cal);
      expect(summary.rated).toBe(0);
      expect(summary.tone).toBe("insufficient");
      expect(summary.buckets).toHaveLength(3);
    });

    it("aggregates only rated, completed answers and ignores unrated later ones", async () => {
      const wrong = { questionId: ids.q1Id, optionId: ids.w1Id, confidence: 3 };
      const first = await submitAttempt({
        userId: users.cal,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `cal-one-${suffix}`,
          answers: [wrong],
        },
      });
      expect(first.calibration.tone).toBe("insufficient");

      const second = await submitAttempt({
        userId: users.cal,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `cal-two-${suffix}`,
          answers: [wrong],
        },
      });
      expect(second.calibration.rated).toBe(1);
      expect(second.calibration.tone).toBe("insufficient");
      expect(second.answers[0]?.confidence).toBe(3);

      // A later correct answer without a rating is stored but excluded.
      await submitAttempt({
        userId: users.cal,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `cal-three-${suffix}`,
          answers: [{ questionId: ids.q1Id, optionId: ids.c1Id }],
        },
      });

      const summary = await getCalibrationSummary(users.cal);
      expect(summary.rated).toBe(2);
      expect(summary.correct).toBe(0);
      expect(summary.actualAccuracy).toBe(0);
      expect(summary.expectedAccuracy).toBe(100);
      expect(summary.gap).toBe(-100);
      expect(summary.tone).toBe("overconfident");
      expect(summary.highConfidenceWrong).toBe(2);
      expect(summary.buckets.find((bucket) => bucket.level === 3)).toMatchObject(
        { answers: 2, correct: 0, accuracy: 0 },
      );
      expect(summary.buckets.find((bucket) => bucket.level === 1)?.answers).toBe(0);
    });
  });

  describe("weekly plan", () => {
    const weekNow = new Date("2026-12-22T10:00:00.000Z");

    it("starts without a plan and stores a valid target for the Saturday week", async () => {
      const initial = await getWeeklyPlan(users.plan, weekNow);
      expect(initial.bounds.weekKey).toBe("2026-12-19");
      expect(initial.view.status).toBe("none");
      expect(initial.view.targetLessons).toBeNull();
      expect(initial.view.completedLessons).toBe(0);

      const saved = await setWeeklyPlan(users.plan, 3, weekNow);
      expect(saved.view).toMatchObject({
        weekKey: "2026-12-19",
        targetLessons: 3,
        completedLessons: 0,
        remaining: 3,
        percent: 0,
        status: "active",
      });

      for (const invalid of [0, 15, 2.5, Number.NaN]) {
        await expect(
          setWeeklyPlan(users.plan, invalid, weekNow),
        ).rejects.toBeInstanceOf(WeeklyPlanError);
      }
      const still = await getWeeklyPlan(users.plan, weekNow);
      expect(still.view.targetLessons).toBe(3);

      // Updating replaces the single row for the week.
      const updated = await setWeeklyPlan(users.plan, 2, weekNow);
      expect(updated.view.targetLessons).toBe(2);
      const rows = await prisma.weeklyPlan.findMany({
        where: { userId: users.plan, weekKey: "2026-12-19" },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]?.targetLessons).toBe(2);
    });

    it("derives progress from distinct completed lessons in the week", async () => {
      const day = new Date("2026-12-20T10:00:00.000Z");
      await createCompletedAttempt({
        userId: users.plan,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: day,
        isCorrect: true,
        key: `plan-one-${suffix}`,
      });
      // A repeated attempt in the same lesson does not count twice.
      await createCompletedAttempt({
        userId: users.plan,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: new Date("2026-12-21T10:00:00.000Z"),
        isCorrect: true,
        key: `plan-repeat-${suffix}`,
      });

      const half = await getWeeklyPlan(users.plan, weekNow);
      expect(half.view).toMatchObject({
        completedLessons: 1,
        targetLessons: 2,
        remaining: 1,
        percent: 50,
        status: "active",
      });

      await createCompletedAttempt({
        userId: users.plan,
        lessonId: ids.lesson2Id,
        questionId: ids.q2Id,
        completedAt: new Date("2026-12-22T09:00:00.000Z"),
        isCorrect: false,
        key: `plan-two-${suffix}`,
      });
      const reached = await getWeeklyPlan(users.plan, weekNow);
      expect(reached.view).toMatchObject({
        completedLessons: 2,
        remaining: 0,
        percent: 100,
        status: "reached",
      });
    });

    it("respects the Saturday-to-Friday UTC instant boundaries", async () => {
      const bounds = (await getWeeklyPlan(users.planBoundary, weekNow)).bounds;
      // Before the local Saturday 00:00 (2026-12-18T20:30Z) is last week.
      await createCompletedAttempt({
        userId: users.planBoundary,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: new Date(bounds.startInstant.getTime() - 1),
        isCorrect: true,
        key: `boundary-before-${suffix}`,
      });
      // Exactly at the next Saturday 00:00 is the next week (exclusive end).
      await createCompletedAttempt({
        userId: users.planBoundary,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: bounds.endInstant,
        isCorrect: true,
        key: `boundary-end-${suffix}`,
      });
      // Incomplete attempts never count.
      await createCompletedAttempt({
        userId: users.planBoundary,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: null,
        isCorrect: true,
        key: `boundary-open-${suffix}`,
      });
      // Inside the week: the first instant and a later lesson.
      await createCompletedAttempt({
        userId: users.planBoundary,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: bounds.startInstant,
        isCorrect: true,
        key: `boundary-start-${suffix}`,
      });
      await createCompletedAttempt({
        userId: users.planBoundary,
        lessonId: ids.lesson2Id,
        questionId: ids.q2Id,
        completedAt: new Date(bounds.endInstant.getTime() - 1),
        isCorrect: true,
        key: `boundary-inside-${suffix}`,
      });

      const view = await getWeeklyPlan(users.planBoundary, weekNow);
      expect(view.view.completedLessons).toBe(2);
      expect(view.bounds.weekKey).toBe("2026-12-19");

      // A different timezone shifts the week window for the same instant.
      const utcBounds = (await getWeeklyPlan(users.planBoundary, weekNow, "UTC"))
        .bounds;
      expect(utcBounds.startInstant.toISOString()).toBe(
        "2026-12-19T00:00:00.000Z",
      );
      expect(utcBounds.endInstant.toISOString()).toBe(
        "2026-12-26T00:00:00.000Z",
      );
    });
  });

  describe("opt-in Arena decision profile", () => {
    const scenario = getArenaScenario("last-ticket")!;
    const evalA = evaluateArena(scenario, [0, 0, 0, 0])!;
    const evalB = evaluateArena(
      scenario,
      scenario.steps.map((step) => step.options.length - 1),
    )!;

    it("never saves anything automatically and validates codes", async () => {
      expect(await getSavedArenaProfile(users.arena)).toBeNull();
      expect(await isArenaResultSaved(users.arena, evalA.code)).toBe(false);

      await expect(
        saveArenaResult(users.arena, "missing", evalA.code),
      ).rejects.toMatchObject({ code: "invalid" });
      await expect(
        saveArenaResult(users.arena, "last-ticket", "v1-9999"),
      ).rejects.toBeInstanceOf(ArenaProfileError);

      const rows = await prisma.savedArenaResult.findMany({
        where: { userId: users.arena },
      });
      expect(rows).toHaveLength(0);
      expect(await getSavedArenaProfile(users.arena)).toBeNull();
    });

    it("saves idempotently per user and code", async () => {
      const first = await saveArenaResult(
        users.arena,
        "last-ticket",
        evalA.code,
      );
      expect(first).toMatchObject({
        saved: true,
        duplicate: false,
        scenarioSlug: "last-ticket",
        code: evalA.code,
        score: evalA.score,
        profileKey: evalA.profile.key,
      });
      expect(await isArenaResultSaved(users.arena, evalA.code)).toBe(true);

      const duplicate = await saveArenaResult(
        users.arena,
        "last-ticket",
        evalA.code,
      );
      expect(duplicate.duplicate).toBe(true);
      const rows = await prisma.savedArenaResult.findMany({
        where: { userId: users.arena },
      });
      expect(rows).toHaveLength(1);

      const second = await saveArenaResult(
        users.arena,
        "last-ticket",
        evalB.code,
      );
      expect(second.duplicate).toBe(evalB.code === evalA.code);
      const profile = await getSavedArenaProfile(users.arena);
      expect(profile).not.toBeNull();
      const distinctCount = evalA.code === evalB.code ? 1 : 2;
      expect(profile!.total).toBe(distinctCount);
      expect(profile!.dimensionAverages).toHaveLength(4);
      expect(profile!.bestScore).toBe(Math.max(evalA.score, evalB.score));
      expect(profile!.profileCounts.reduce((sum, item) => sum + item.count, 0)).toBe(
        distinctCount,
      );

      // Another learner's profile is untouched; the same code can be saved
      // explicitly by a different account.
      expect(await getSavedArenaProfile(users.arenaOther)).toBeNull();
      expect(await isArenaResultSaved(users.arenaOther, evalA.code)).toBe(false);
      const otherSave = await saveArenaResult(
        users.arenaOther,
        "last-ticket",
        evalA.code,
      );
      expect(otherSave.duplicate).toBe(false);
      const otherProfile = await getSavedArenaProfile(users.arenaOther);
      expect(otherProfile?.total).toBe(1);
      expect(otherProfile?.averageScore).toBe(evalA.score);
    });
  });

  describe("study pact", () => {
    const pactNow = new Date();

    it("rejects invalid targets, strangers, self and pending friendships", async () => {
      for (const invalid of [0, 8, 2.5, Number.NaN]) {
        await expect(
          setStudyPact(users.pactA, users.pactB, invalid, pactNow),
        ).rejects.toMatchObject({ code: "invalid" });
      }
      await expect(
        setStudyPact(users.pactA, users.pactC, 3, pactNow),
      ).rejects.toMatchObject({ code: "forbidden" });
      await expect(
        setStudyPact(users.pactA, users.pactA, 3, pactNow),
      ).rejects.toBeInstanceOf(StudyPactError);
      await expect(
        setStudyPact(users.pactA, users.pactA, 3, pactNow),
      ).rejects.toMatchObject({ code: "invalid" });
      await expect(
        setStudyPact(users.pactPending, users.pactA, 3, pactNow),
      ).rejects.toMatchObject({ code: "forbidden" });
    });

    it("creates one pact per pair and week, normalizing the pair", async () => {
      const pair = pactPair;
      // Two reversed requests race on the unique pair/week key: one creates
      // the row and the other converges on it instead of throwing P2002.
      const results = await Promise.all([
        setStudyPact(users.pactA, users.pactB, 3, pactNow),
        setStudyPact(users.pactB, users.pactA, 3, pactNow),
      ]);
      const created = results.find((result) => result.outcome === "created");
      if (!created) throw new Error("expected one request to create the pact");
      const same = results.find((result) => result !== created)!;
      expect(same.outcome).toBe("unchanged");
      expect(same.pact.id).toBe(created.pact.id);
      expect(created.pact).toMatchObject({
        pairKey: pair.pairKey,
        weekKey: studyPactWeek(pactNow).startDay,
        targetLessons: 3,
        accepted: false,
        acceptedAt: null,
      });

      const changed = await setStudyPact(users.pactB, users.pactA, 4, pactNow);
      expect(changed.outcome).toBe("updated");
      expect(changed.pact.id).toBe(created.pact.id);
      expect(changed.pact.targetLessons).toBe(4);
      expect(changed.pact.accepted).toBe(false);

      const rows = await prisma.studyPact.findMany({
        where: { pairKey: pair.pairKey, weekKey: created.pact.weekKey },
      });
      expect(rows).toHaveLength(1);
    });

    it("is pending until the responder accepts and rejects invalid acceptors", async () => {
      const pair = pactPair;
      const pact = await prisma.studyPact.findFirstOrThrow({
        where: { pairKey: pair.pairKey, weekKey: studyPactWeek(pactNow).startDay },
        select: { id: true },
      });

      const pendingForRequester = await getStudyPactOverview(
        pair.requesterId,
        pactNow,
      );
      const entryForRequester = pendingForRequester.entries.find(
        (entry) =>
          entry.friend.id ===
          (pair.requesterId === users.pactA ? users.pactB : users.pactA),
      )!;
      expect(entryForRequester.role).toBe("requester");
      expect(entryForRequester.canAccept).toBe(false);
      expect(entryForRequester.pact?.accepted).toBe(false);
      expect(entryForRequester.mine).toBeNull();
      expect(entryForRequester.theirs).toBeNull();

      const pendingForResponder = await getStudyPactOverview(
        pair.responderId,
        pactNow,
      );
      const entryForResponder = pendingForResponder.entries.find(
        (entry) => entry.friend.id === pair.requesterId,
      )!;
      expect(entryForResponder.role).toBe("responder");
      expect(entryForResponder.canAccept).toBe(true);
      expect(entryForResponder.pact?.id).toBe(pact.id);

      // The requester cannot accept their own invitation, nor can a stranger.
      await expect(
        acceptStudyPact(pair.requesterId, pact.id, pactNow),
      ).rejects.toBeInstanceOf(StudyPactError);
      await expect(
        acceptStudyPact(pair.requesterId, pact.id, pactNow),
      ).rejects.toMatchObject({ code: "forbidden" });
      await expect(
        acceptStudyPact(users.pactC, pact.id, pactNow),
      ).rejects.toMatchObject({ code: "forbidden" });
      await expect(
        acceptStudyPact(pair.responderId, "missing-pact", pactNow),
      ).rejects.toMatchObject({ code: "not_found" });
      await expect(
        acceptStudyPact(pair.responderId, "   ", pactNow),
      ).rejects.toMatchObject({ code: "invalid" });
      // A pact from this week cannot be accepted with next week's clock.
      await expect(
        acceptStudyPact(
          pair.responderId,
          pact.id,
          new Date(pactNow.getTime() + 8 * 24 * 60 * 60 * 1000),
        ),
      ).rejects.toMatchObject({ code: "conflict" });

      const accepts = await Promise.all([
        acceptStudyPact(pair.responderId, pact.id, pactNow),
        acceptStudyPact(pair.responderId, pact.id, pactNow),
      ]);
      const accepted = accepts.find((result) => !result.duplicate);
      const duplicate = accepts.find((result) => result.duplicate);
      expect(accepted).toBeDefined();
      expect(duplicate).toBeDefined();
      expect(accepted!.pact.accepted).toBe(true);
      expect(accepted!.pact.acceptedAt).not.toBeNull();
    });

    it("refuses acceptance after the friendship was removed", async () => {
      const pair = studyPactPair(users.pactC, users.pactPending)!;
      await prisma.friendship.create({
        data: {
          requesterId: pair.requesterId,
          addresseeId: pair.responderId,
          pairKey: pair.pairKey,
          status: "ACCEPTED",
        },
      });
      const offered = await setStudyPact(
        users.pactC,
        users.pactPending,
        3,
        pactNow,
      );
      expect(offered.outcome).toBe("created");

      await prisma.friendship.delete({ where: { pairKey: pair.pairKey } });
      await expect(
        acceptStudyPact(pair.responderId, offered.pact.id, pactNow),
      ).rejects.toMatchObject({ code: "forbidden" });

      const row = await prisma.studyPact.findUniqueOrThrow({
        where: { id: offered.pact.id },
        select: { acceptedAt: true },
      });
      expect(row.acceptedAt).toBeNull();
    });

    it("derives both sides' progress from completed lessons in the pact week", async () => {
      const pair = pactPair;
      const week = studyPactWeek(pactNow);
      const inside = new Date(week.start.getTime() + 60 * 60 * 1000);
      const before = new Date(week.start.getTime() - 60 * 60 * 1000);

      // Requester: one distinct lesson inside the week, repeats and outside
      // attempts ignored.
      await createCompletedAttempt({
        userId: pair.requesterId,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: inside,
        isCorrect: true,
        key: `pact-req-1-${suffix}`,
      });
      await createCompletedAttempt({
        userId: pair.requesterId,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: new Date(inside.getTime() + 1000),
        isCorrect: true,
        key: `pact-req-repeat-${suffix}`,
      });
      await createCompletedAttempt({
        userId: pair.requesterId,
        lessonId: ids.lesson2Id,
        questionId: ids.q2Id,
        completedAt: before,
        isCorrect: true,
        key: `pact-req-outside-${suffix}`,
      });
      // Responder: two distinct lessons inside the week.
      await createCompletedAttempt({
        userId: pair.responderId,
        lessonId: ids.lesson1Id,
        questionId: ids.q1Id,
        completedAt: inside,
        isCorrect: true,
        key: `pact-res-1-${suffix}`,
      });
      await createCompletedAttempt({
        userId: pair.responderId,
        lessonId: ids.lesson2Id,
        questionId: ids.q2Id,
        completedAt: inside,
        isCorrect: true,
        key: `pact-res-2-${suffix}`,
      });

      const pact = await prisma.studyPact.findFirstOrThrow({
        where: {
          pairKey: pair.pairKey,
          weekKey: week.startDay,
        },
        select: { targetLessons: true },
      });
      expect(pact.targetLessons).toBe(4);

      const reqOverview = await getStudyPactOverview(pair.requesterId, pactNow);
      const reqEntry = reqOverview.entries.find(
        (entry) => entry.friend.id === pair.responderId,
      )!;
      expect(reqEntry.role).toBe("requester");
      expect(reqEntry.canAccept).toBe(false);
      expect(reqEntry.mine).toMatchObject({
        completed: 1,
        target: 4,
        remaining: 3,
        percent: 25,
        reached: false,
        label: "۱ از ۴ درس",
      });
      expect(reqEntry.theirs).toMatchObject({
        completed: 2,
        target: 4,
        remaining: 2,
        percent: 50,
        reached: false,
        label: "۲ از ۴ درس",
      });

      const resOverview = await getStudyPactOverview(pair.responderId, pactNow);
      const resEntry = resOverview.entries.find(
        (entry) => entry.friend.id === pair.requesterId,
      )!;
      expect(resEntry.role).toBe("responder");
      expect(resEntry.mine).toMatchObject({
        completed: 2,
        target: 4,
        label: "۲ از ۴ درس",
      });
      expect(resEntry.theirs).toMatchObject({
        completed: 1,
        target: 4,
        label: "۱ از ۴ درس",
      });
    });

    it("resets acceptance when the target changes and labels reached progress", async () => {
      const pair = pactPair;
      const changed = await setStudyPact(
        pair.requesterId,
        pair.responderId,
        2,
        pactNow,
      );
      expect(changed.outcome).toBe("updated");
      expect(changed.pact.accepted).toBe(false);
      expect(changed.pact.targetLessons).toBe(2);

      const pending = await getStudyPactOverview(pair.responderId, pactNow);
      const pendingEntry = pending.entries.find(
        (entry) => entry.friend.id === pair.requesterId,
      )!;
      expect(pendingEntry.canAccept).toBe(true);
      expect(pendingEntry.mine).toBeNull();

      await acceptStudyPact(pair.responderId, changed.pact.id, pactNow);
      const active = await getStudyPactOverview(pair.requesterId, pactNow);
      const activeEntry = active.entries.find(
        (entry) => entry.friend.id === pair.responderId,
      )!;
      expect(activeEntry.theirs).toMatchObject({
        completed: 2,
        target: 2,
        remaining: 0,
        percent: 100,
        reached: true,
        label: "۲ درس کامل شد؛ به عهد رسید",
      });
    });
  });

  describe("pet learning mirror", () => {
    it("starts neutral for a learner with no activity", async () => {
      const mirror = await getPetLearningMirror(users.pet);
      expect(mirror.tone).toBe("new");
      expect(mirror.facts.map((fact) => fact.value)).toEqual(["۰", "—", "۰", "۰"]);
    });

    it("mirrors persisted learning facts without writing anything", async () => {
      await prisma.pet.create({
        data: { userId: users.petCal, species: "CAT", careBonus: 12 },
      });

      const wrong = {
        questionId: ids.q1Id,
        optionId: ids.w1Id,
        confidence: 3,
      };
      await submitAttempt({
        userId: users.petCal,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `pet-cal-1-${suffix}`,
          answers: [wrong],
        },
      });
      await submitAttempt({
        userId: users.petCal,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `pet-cal-2-${suffix}`,
          answers: [wrong],
        },
      });
      await savePersonalRule(users.petCal, ids.q1Id, "قبل از انتخاب دلیل مخالف بیاور");

      const beforeUser = await prisma.user.findUniqueOrThrow({
        where: { id: users.petCal },
        select: { xp: true, currentStreak: true, longestStreak: true, streakGraceCards: true },
      });
      const beforePet = await prisma.pet.findUniqueOrThrow({
        where: { userId: users.petCal },
        select: {
          careBonus: true,
          lastBubbleAt: true,
          lastReactionCode: true,
          lastInteractionAt: true,
        },
      });

      const mirror = await getPetLearningMirror(users.petCal);
      expect(mirror.tone).toBe("steady");
      expect(mirror.message).toContain("دلیل مخالف");
      const factMap = Object.fromEntries(
        mirror.facts.map((fact) => [fact.label, fact.value]),
      );
      expect(factMap["درس کامل‌شده"]).toBe("۱");
      expect(factMap["دقت ۷ روز اخیر"]).toBe("۰٪");
      expect(factMap["روزهای فعال ۷ روز اخیر"]).toBe("۱");
      expect(factMap["قانون شخصی"]).toBe("۱");

      const afterUser = await prisma.user.findUniqueOrThrow({
        where: { id: users.petCal },
        select: { xp: true, currentStreak: true, longestStreak: true, streakGraceCards: true },
      });
      const afterPet = await prisma.pet.findUniqueOrThrow({
        where: { userId: users.petCal },
        select: {
          careBonus: true,
          lastBubbleAt: true,
          lastReactionCode: true,
          lastInteractionAt: true,
        },
      });
      expect(afterUser).toEqual(beforeUser);
      expect(afterPet).toEqual(beforePet);
    });
  });

  describe("course path", () => {
    it("orders stations and aligns mastery with the mastery map", async () => {
      const before = await getCoursePath(courseSlug, users.course);
      expect(before).not.toBeNull();
      expect(before!.course.lessons.map((lesson) => lesson.id)).toEqual([
        ids.lesson1Id,
        ids.lesson2Id,
      ]);
      expect(before!.path.stations.map((station) => station.status)).toEqual([
        "current",
        "upcoming",
      ]);
      expect(before!.path.currentLessonId).toBe(ids.lesson1Id);
      expect(before!.path.completedCount).toBe(0);
      expect(before!.path.suggestedReviewLessonId).toBeNull();

      await submitAttempt({
        userId: users.course,
        lessonId: ids.lesson1Id,
        payload: {
          idempotencyKey: `course-1-${suffix}`,
          answers: [{ questionId: ids.q1Id, optionId: ids.c1Id }],
        },
      });

      const mid = await getCoursePath(courseSlug, users.course);
      const masteryMap = await getMasteryMap(users.course);
      const masteryCourse = masteryMap.courses.find(
        (course) => course.slug === courseSlug,
      )!;
      const masteryByLesson = new Map(
        masteryCourse.lessons.map((lesson) => [lesson.id, lesson.mastery.status]),
      );
      expect(mid!.path.stations.map((station) => station.status)).toEqual([
        "completed",
        "current",
      ]);
      expect(mid!.path.currentLessonId).toBe(ids.lesson2Id);
      expect(mid!.path.completedCount).toBe(1);
      for (const station of mid!.path.stations) {
        expect(station.masteryStatus).toBe(masteryByLesson.get(station.lessonId));
      }

      await submitAttempt({
        userId: users.course,
        lessonId: ids.lesson2Id,
        payload: {
          idempotencyKey: `course-2-${suffix}`,
          answers: [{ questionId: ids.q2Id, optionId: ids.c2Id }],
        },
      });
      const done = await getCoursePath(courseSlug, users.course);
      expect(done!.path.completedCount).toBe(2);
      expect(done!.path.currentLessonId).toBeNull();
      expect(done!.path.stations.every((station) => station.status === "completed")).toBe(
        true,
      );
      if (done!.path.suggestedReviewLessonId) {
        const suggested = done!.path.stations.find(
          (station) => station.lessonId === done!.path.suggestedReviewLessonId,
        )!;
        expect(suggested.recommendedReview).toBe(true);
        expect(suggested.status).toBe("completed");
        expect(suggested.masteryStatus).toBe("practicing");
      }
    });

    it("returns null for unknown or unpublished courses", async () => {
      expect(await getCoursePath("missing-course", users.course)).toBeNull();
      expect(await getCoursePath(draftCourseSlug, users.course)).toBeNull();
    });
  });
});
