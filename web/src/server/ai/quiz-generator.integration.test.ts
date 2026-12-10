import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { QuizGenerationProvider } from "./provider";
import {
  generateAndCacheQuiz,
  generateQuizForLesson,
  QuizGenerationError,
} from "./quiz-generator";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const directSlug = `ai-test-${suffix}`;
const badSlug = `ai-test-bad-${suffix}`;
const failSlug = `ai-test-fail-${suffix}`;
const lessonSlug = `ai-lesson-${suffix}`;

const content =
  "این یک متن آزمایشی به اندازهٔ کافی بلند است تا قرارداد ورودی تولید کوییز را برآورده کند.";

const baseInput = {
  lessonTitle: "AI Test Lesson",
  lessonContent: content,
  variants: 2,
  questionsPerVariant: 2,
  difficulty: "intermediate" as const,
};

describe.skipIf(!hasDatabase)("AI quiz generator (integration)", () => {
  let courseId = "";

  beforeAll(async () => {
    const course = await prisma.course.create({
      data: {
        slug: `ai-course-${suffix}`,
        title: "AI test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    courseId = course.id;

    await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: lessonSlug,
        title: "AI test lesson",
        content,
        order: 1,
      },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.aiQuizGeneration.deleteMany({
      where: {
        lessonSlug: { in: [directSlug, badSlug, failSlug, lessonSlug] },
      },
    });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.$disconnect();
  });

  it("generates once, caches the validated output, and reuses it", async () => {
    const first = await generateAndCacheQuiz({
      ...baseInput,
      lessonSlug: directSlug,
    });

    expect(first.cached).toBe(false);
    expect(first.provider).toBe("mock");
    expect(first.quiz.lessonSlug).toBe(directSlug);
    expect(first.quiz.variants).toHaveLength(2);

    const second = await generateAndCacheQuiz({
      ...baseInput,
      lessonSlug: directSlug,
    });

    expect(second.cached).toBe(true);
    expect(second.quiz).toEqual(first.quiz);
    expect(second.cacheKey).toBe(first.cacheKey);

    const rows = await prisma.aiQuizGeneration.findMany({
      where: { lessonSlug: directSlug },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].provider).toBe("mock");
  });

  it("rejects an invalid provider response and caches nothing", async () => {
    const badProvider: QuizGenerationProvider = {
      name: "bad",
      model: "bad-v1",
      async generate() {
        return { lessonSlug: badSlug, variants: [] };
      },
    };

    await expect(
      generateAndCacheQuiz(
        { ...baseInput, lessonSlug: badSlug },
        { provider: badProvider },
      ),
    ).rejects.toMatchObject({ code: "invalid_output" });

    expect(
      await prisma.aiQuizGeneration.count({ where: { lessonSlug: badSlug } }),
    ).toBe(0);
  });

  it("does not cache a provider failure", async () => {
    const failingProvider: QuizGenerationProvider = {
      name: "failing",
      model: "failing-v1",
      async generate() {
        throw new Error("network down");
      },
    };

    await expect(
      generateAndCacheQuiz(
        { ...baseInput, lessonSlug: failSlug },
        { provider: failingProvider },
      ),
    ).rejects.toBeInstanceOf(QuizGenerationError);

    expect(
      await prisma.aiQuizGeneration.count({ where: { lessonSlug: failSlug } }),
    ).toBe(0);
  });

  it("loads a published lesson and caches by its content", async () => {
    const first = await generateQuizForLesson(lessonSlug, {
      variants: 2,
      questionsPerVariant: 2,
    });

    expect(first.cached).toBe(false);
    expect(first.quiz.lessonSlug).toBe(lessonSlug);
    expect(first.quiz.variants).toHaveLength(2);
    expect(first.quiz.variants[0].questions).toHaveLength(2);

    const second = await generateQuizForLesson(lessonSlug, {
      variants: 2,
      questionsPerVariant: 2,
    });
    expect(second.cached).toBe(true);
    expect(second.cacheKey).toBe(first.cacheKey);
  });

  it("throws a clear error for an unknown lesson", async () => {
    await expect(
      generateQuizForLesson(`missing-${suffix}`),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
