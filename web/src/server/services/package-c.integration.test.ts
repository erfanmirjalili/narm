import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { BADGE_AUDIT_CAVEAT } from "@/domain/gamification/badge-audit";
import { INSIGHTS_CAVEAT } from "@/domain/learning/insights";
import { PORTFOLIO_CAVEAT } from "@/domain/learning/portfolio";
import { getAchievementAudit, getAdminBadgeAudit } from "./badge-audit";
import { getLearnerPortfolio } from "./learner-portfolio";
import { getLearningInsights } from "./learning-insights";

/**
 * Integration coverage for Package C services (badge audit, learning insights
 * and portfolio evidence rubric) against the real PostgreSQL database. Rows
 * use an isolated suffix and are removed afterwards; skipped when DATABASE_URL
 * is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function email(key: string): string {
  return `pc-${key}-${suffix}@narm.test`;
}

const userKeys = [
  "audit",
  "adminFresh",
  "insights",
  "portfolio",
] as const;
type UserKey = (typeof userKeys)[number];
const users = {} as Record<UserKey, string>;

const ids = {
  courseId: "",
  lessonAId: "",
  lessonBId: "",
  questionIds: [] as string[],
  badgeValidId: "",
  badgeInvalidId: "",
};
const badgeCodes = {
  valid: `pc_audit_valid_${suffix}`,
  invalid: `pc_audit_invalid_${suffix}`,
};

const NOW = new Date("2026-12-22T12:00:00.000Z");

async function createCompletedAttempt(input: {
  userId: string;
  lessonId: string;
  key: string;
  createdAt?: Date;
  answers: { questionId: string; isCorrect: boolean }[];
}) {
  const createdAt = input.createdAt ?? NOW;
  const correct = input.answers.filter((answer) => answer.isCorrect).length;
  return prisma.lessonAttempt.create({
    data: {
      userId: input.userId,
      lessonId: input.lessonId,
      idempotencyKey: input.key,
      score: correct,
      maxScore: input.answers.length,
      completedAt: createdAt,
      createdAt,
      answers: {
        create: input.answers.map((answer) => ({
          questionId: answer.questionId,
          isCorrect: answer.isCorrect,
        })),
      },
    },
    select: { id: true },
  });
}

describe.skipIf(!hasDatabase)("Package C services (integration)", () => {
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

    const course = await prisma.course.create({
      data: {
        slug: `pc-course-${suffix}`,
        title: "دورهٔ بستهٔ ج",
        description: "دورهٔ آزمایشی بستهٔ ج",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const lessonA = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "lesson-insights",
        title: "درس بینش",
        content: "# بینش",
        order: 1,
      },
      select: { id: true },
    });
    ids.lessonAId = lessonA.id;

    const lessonB = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "lesson-portfolio",
        title: "درس کارنامه",
        content: "# کارنامه",
        order: 2,
      },
      select: { id: true },
    });
    ids.lessonBId = lessonB.id;

    for (let index = 0; index < 8; index += 1) {
      const question = await prisma.question.create({
        data: {
          lessonId: lessonA.id,
          type: "SINGLE_CHOICE",
          prompt: `سؤال آزمایشی ${index + 1}`,
          order: index + 1,
        },
        select: { id: true },
      });
      ids.questionIds.push(question.id);
    }

    const validBadge = await prisma.badge.create({
      data: {
        code: badgeCodes.valid,
        title: "نشان آزمایشی معتبر",
        description: "برای آزمون ممیزی",
        criteria: { type: "lessons_completed" },
        threshold: 1,
        active: true,
        order: 9000,
      },
      select: { id: true },
    });
    ids.badgeValidId = validBadge.id;

    const invalidBadge = await prisma.badge.create({
      data: {
        code: badgeCodes.invalid,
        title: "نشان آزمایشی نامعتبر",
        description: "شرط نامعتبر برای آزمون ممیزی",
        criteria: { type: "unknown_stat" },
        threshold: 0,
        active: true,
        order: 9001,
      },
      select: { id: true },
    });
    ids.badgeInvalidId = invalidBadge.id;

    // A fresh eligible learner with no badge awarded yet, for the admin audit.
    await createCompletedAttempt({
      userId: users.adminFresh,
      lessonId: ids.lessonAId,
      key: `pc-admin-fresh-${suffix}`,
      answers: [{ questionId: ids.questionIds[0]!, isCorrect: true }],
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({
      where: { email: { contains: suffix } },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.badge.deleteMany({
      where: { code: { in: [badgeCodes.valid, badgeCodes.invalid] } },
    });
    await prisma.$disconnect();
  });

  describe("badge audit", () => {
    it("derives read-only progress, eligibility and invalid definitions", async () => {
      const initial = await getAchievementAudit(users.audit, NOW);
      expect(initial.caveat).toBe(BADGE_AUDIT_CAVEAT);
      const valid = initial.badges.find(
        (badge) => badge.code === badgeCodes.valid,
      );
      expect(valid).toMatchObject({
        earnedAt: null,
        valid: true,
        progress: {
          current: 0,
          target: 1,
          percent: 0,
          label: "۰ از ۱ درس کامل‌شده",
          eligibleNow: false,
        },
      });

      const invalid = initial.badges.find(
        (badge) => badge.code === badgeCodes.invalid,
      );
      expect(invalid?.valid).toBe(false);
      expect(invalid?.progress).toBeNull();
      expect(invalid?.issues.length).toBeGreaterThan(0);

      await createCompletedAttempt({
        userId: users.audit,
        lessonId: ids.lessonAId,
        key: `pc-audit-${suffix}`,
        answers: [{ questionId: ids.questionIds[0]!, isCorrect: true }],
      });

      const eligible = await getAchievementAudit(users.audit, NOW);
      const pending = eligible.badges.find(
        (badge) => badge.code === badgeCodes.valid,
      );
      expect(pending?.progress).toMatchObject({
        current: 1,
        target: 1,
        percent: 100,
        label: "۱ از ۱ درس کامل‌شده",
        eligibleNow: true,
      });
      expect(eligible.summary.eligiblePending).toBeGreaterThanOrEqual(1);

      await prisma.userBadge.create({
        data: {
          userId: users.audit,
          badgeId: ids.badgeValidId,
          earnedAt: NOW,
        },
      });
      const earned = await getAchievementAudit(users.audit, NOW);
      const awarded = earned.badges.find(
        (badge) => badge.code === badgeCodes.valid,
      );
      expect(awarded?.earnedAt?.toISOString()).toBe(NOW.toISOString());
      expect(awarded?.progress).toBeNull();
      expect(
        await prisma.userBadge.count({
          where: { userId: users.audit, badgeId: ids.badgeValidId },
        }),
      ).toBe(1);
    });

    it("audits the catalog and exposes missing awards without writing", async () => {
      const audit = await getAdminBadgeAudit(NOW);
      expect(audit.caveat).toBe(BADGE_AUDIT_CAVEAT);
      expect(audit.summary.learners).toBeGreaterThanOrEqual(1);

      const valid = audit.rows.find((row) => row.code === badgeCodes.valid);
      expect(valid).toMatchObject({
        valid: true,
        criteriaType: "lessons_completed",
        criteriaLabel: "درس کامل‌شده",
        target: 1,
      });
      expect(valid!.eligibleNowCount).toBeGreaterThanOrEqual(1);
      expect(valid!.missingAwardCount).toBeGreaterThanOrEqual(1);

      const invalid = audit.rows.find((row) => row.code === badgeCodes.invalid);
      expect(invalid).toMatchObject({
        valid: false,
        eligibleNowCount: 0,
        missingAwardCount: 0,
      });
      expect(invalid!.issues.length).toBeGreaterThan(0);

      // Reading the audit twice must never create an award for the fresh user.
      const before = await prisma.userBadge.count({
        where: { userId: users.adminFresh },
      });
      await getAdminBadgeAudit(NOW);
      const after = await prisma.userBadge.count({
        where: { userId: users.adminFresh },
      });
      expect(after).toBe(before);
    });
  });

  describe("learning insights", () => {
    it("derives patterns from completed answers inside the window only", async () => {
      const answers = ids.questionIds.map((questionId, index) => ({
        questionId,
        isCorrect: index < 4,
      }));
      await createCompletedAttempt({
        userId: users.insights,
        lessonId: ids.lessonAId,
        key: `pc-insights-${suffix}`,
        createdAt: NOW,
        answers,
      });

      // Incomplete attempts and old answers must not be counted.
      await prisma.lessonAttempt.create({
        data: {
          userId: users.insights,
          lessonId: ids.lessonAId,
          idempotencyKey: `pc-insights-incomplete-${suffix}`,
          score: 1,
          maxScore: 1,
          completedAt: null,
          createdAt: NOW,
          answers: {
            create: [
              { questionId: ids.questionIds[0]!, isCorrect: true },
            ],
          },
        },
      });
      await createCompletedAttempt({
        userId: users.insights,
        lessonId: ids.lessonBId,
        key: `pc-insights-old-${suffix}`,
        createdAt: new Date("2026-01-01T08:00:00.000Z"),
        answers: [{ questionId: ids.questionIds[1]!, isCorrect: false }],
      });

      const insights = await getLearningInsights(users.insights, NOW, "UTC");
      expect(insights.caveat).toBe(INSIGHTS_CAVEAT);
      expect(insights.overview).toEqual({
        answers: 8,
        accuracy: 50,
        activeDays: 1,
        windowDays: 30,
        minAnswers: 8,
      });
      const byKey = new Map(
        insights.insights.map((insight) => [insight.key, insight]),
      );
      expect(byKey.get("trend")?.ready).toBe(true);
      expect(byKey.get("question-types")?.ready).toBe(true);
      expect(byKey.get("question-types")?.body).toContain("چهارگزینه‌ای");
      expect(byKey.get("focus-lesson")?.ready).toBe(true);
      expect(byKey.get("focus-lesson")?.metric).toContain("درس بینش");
      expect(byKey.get("focus-lesson")?.body).toContain("قفل نمی‌شود");
      expect(byKey.get("repeated-mistakes")?.ready).toBe(true);
      expect(byKey.get("repeated-mistakes")?.metric).toBe("بدون تکرار");
      expect(insights.readyCount).toBeGreaterThanOrEqual(4);
    });
  });

  describe("portfolio evidence rubric", () => {
    it("scores lessons from persisted evidence without writing anything", async () => {
      const day1 = new Date("2026-12-10T09:00:00.000Z");
      const day2 = new Date("2026-12-11T09:00:00.000Z");
      const day3 = new Date("2026-12-12T09:00:00.000Z");
      const rows = [
        {
          kind: "DIAGNOSE" as const,
          lessonId: ids.lessonAId,
          isCorrect: true,
          helpLevel: "NONE" as const,
          occurredAt: day1,
        },
        {
          kind: "APPLY" as const,
          lessonId: ids.lessonAId,
          isCorrect: true,
          helpLevel: "NONE" as const,
          occurredAt: day1,
        },
        {
          kind: "DELAYED" as const,
          lessonId: ids.lessonAId,
          isCorrect: true,
          helpLevel: "NONE" as const,
          occurredAt: day2,
        },
        {
          kind: "APPLY" as const,
          lessonId: ids.lessonAId,
          isCorrect: false,
          helpLevel: "HINT" as const,
          occurredAt: day3,
        },
        {
          kind: "DIAGNOSE" as const,
          lessonId: ids.lessonBId,
          isCorrect: false,
          helpLevel: "NONE" as const,
          occurredAt: day1,
        },
      ];
      await prisma.learningEvidence.createMany({
        data: rows.map((row, index) => ({
          userId: users.portfolio,
          lessonId: row.lessonId,
          questionId: null,
          kind: row.kind,
          source: "QUIZ_ATTEMPT",
          sourceId: `pc-portfolio-${index}`,
          eventKey: `pc-portfolio-${suffix}-${index}`,
          isCorrect: row.isCorrect,
          helpLevel: row.helpLevel,
          occurredAt: row.occurredAt,
        })),
      });

      const xpBefore = await prisma.xpEvent.count({
        where: { userId: users.portfolio },
      });

      const portfolio = await getLearnerPortfolio(
        users.portfolio,
        NOW,
        "UTC",
      );
      expect(portfolio.caveat).toBe(PORTFOLIO_CAVEAT);
      const course = portfolio.courses.find(
        (item) => item.slug === `pc-course-${suffix}`,
      );
      expect(course).toBeDefined();
      const lessonA = course!.lessons.find(
        (lesson) => lesson.id === ids.lessonAId,
      )!;
      expect(lessonA.rubric).toMatchObject({
        points: 8,
        maxPoints: 8,
        band: "complete",
        bandLabel: "شواهد کامل",
        evidenceCount: 4,
      });
      expect(
        lessonA.rubric.criteria.map((criterion) => criterion.level),
      ).toEqual([2, 2, 2, 2]);

      const lessonB = course!.lessons.find(
        (lesson) => lesson.id === ids.lessonBId,
      )!;
      expect(lessonB.rubric).toMatchObject({
        points: 1,
        band: "emerging",
        evidenceCount: 1,
      });
      expect(
        lessonB.rubric.criteria.find((item) => item.key === "delayed")?.level,
      ).toBe(0);

      expect(portfolio.summary.evidenceCount).toBeGreaterThanOrEqual(5);
      expect(portfolio.summary.complete).toBeGreaterThanOrEqual(1);
      expect(portfolio.summary.emerging).toBeGreaterThanOrEqual(1);
      expect(course!.withEvidenceCount).toBe(2);

      expect(
        await prisma.xpEvent.count({ where: { userId: users.portfolio } }),
      ).toBe(xpBefore);
    });
  });
});
