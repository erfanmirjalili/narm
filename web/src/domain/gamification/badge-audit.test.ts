import { describe, expect, it } from "vitest";
import type { BadgeStats } from "./badges";
import {
  auditBadgeCatalog,
  auditLearnerBadges,
  summarizeLearnerBadgeAudit,
  type BadgeAuditDefinition,
  type BadgeCatalogUser,
} from "./badge-audit";

const stats: BadgeStats = {
  lessonsCompleted: 2,
  perfectQuizzes: 1,
  currentStreak: 3,
  level: 2,
  friends: 0,
  totalAnswers: 12,
};

const definitions: BadgeAuditDefinition[] = [
  {
    code: "first_lesson",
    title: "اولین قدم",
    criteria: { type: "lessons_completed" },
    threshold: 1,
    order: 10,
  },
  {
    code: "streak_7",
    title: "هفت روز پیوسته",
    criteria: { type: "current_streak" },
    threshold: 7,
    order: 30,
  },
  {
    code: "answers_100",
    title: "صد پاسخ",
    criteria: { type: "total_answers" },
    threshold: 100,
    order: 80,
  },
  {
    code: "broken",
    title: "نامعتبر",
    criteria: { type: "unknown_stat" },
    threshold: 3,
    order: 90,
  },
  {
    code: "bad_threshold",
    title: "آستانهٔ نامعتبر",
    criteria: { type: "level" },
    threshold: 0,
    order: 95,
  },
];

describe("auditLearnerBadges", () => {
  it("computes Persian progress for unearned badges and flags invalid ones", () => {
    const rows = auditLearnerBadges(
      definitions,
      stats,
      new Set(["first_lesson"]),
    );
    const byCode = new Map(rows.map((row) => [row.code, row]));

    const earned = byCode.get("first_lesson")!;
    expect(earned.earned).toBe(true);
    expect(earned.eligibleNow).toBe(true);
    expect(earned.progressLabel).toBeNull();

    const streak = byCode.get("streak_7")!;
    expect(streak.valid).toBe(true);
    expect(streak.earned).toBe(false);
    expect(streak.eligibleNow).toBe(false);
    expect(streak.progressLabel).toBe("۳ از ۷ روز پیوسته");
    expect(streak.percent).toBe(43);

    const answers = byCode.get("answers_100")!;
    expect(answers.progressLabel).toBe("۱۲ از ۱۰۰ پاسخ ثبت‌شده");
    expect(answers.percent).toBe(12);

    const broken = byCode.get("broken")!;
    expect(broken.valid).toBe(false);
    expect(broken.eligibleNow).toBe(false);
    expect(broken.progressLabel).toBeNull();
    expect(broken.issues[0]).toContain("نامعتبر");

    const threshold = byCode.get("bad_threshold")!;
    expect(threshold.valid).toBe(false);
    expect(threshold.issues[0]).toContain("آستانه");
  });

  it("marks an unearned badge the learner now qualifies for", () => {
    const [rows] = [auditLearnerBadges(definitions.slice(0, 1), stats, new Set())];
    expect(rows[0]).toMatchObject({
      earned: false,
      eligibleNow: true,
      valid: true,
    });
    expect(summarizeLearnerBadgeAudit(rows)).toEqual({
      total: 1,
      earned: 0,
      eligiblePending: 1,
      invalid: 0,
    });
  });

  it("summarizes earned, pending and invalid definitions", () => {
    const rows = auditLearnerBadges(
      definitions,
      stats,
      new Set(["first_lesson"]),
    );
    expect(summarizeLearnerBadgeAudit(rows)).toEqual({
      total: 5,
      earned: 1,
      eligiblePending: 0,
      invalid: 2,
    });
  });
});

describe("auditBadgeCatalog", () => {
  const catalogStats = { ...stats, totalAnswers: 100 };
  const users: BadgeCatalogUser[] = [
    {
      userId: "u1",
      stats: catalogStats,
      earnedCodes: new Set(["first_lesson"]),
    },
    {
      userId: "u2",
      stats: { ...stats, lessonsCompleted: 0, perfectQuizzes: 0, totalAnswers: 0 },
      earnedCodes: new Set(),
    },
  ];

  it("finds eligible users without an award and counts awards", () => {
    const catalog = auditBadgeCatalog(definitions, users);
    const byCode = new Map(catalog.rows.map((row) => [row.code, row]));

    const first = byCode.get("first_lesson")!;
    expect(first.earnedCount).toBe(1);
    expect(first.eligibleNowCount).toBe(1);
    expect(first.missingAwardCount).toBe(0);

    // Both users have enough answers/lessons to qualify for some badges that
    // were never awarded, which the audit exposes without mutating anything.
    const answers = byCode.get("answers_100")!;
    expect(answers.earnedCount).toBe(0);
    expect(answers.eligibleNowCount).toBe(1);
    expect(answers.missingAwardCount).toBe(1);

    expect(byCode.get("broken")).toMatchObject({
      valid: false,
      eligibleNowCount: 0,
      missingAwardCount: 0,
    });
    expect(catalog.summary).toMatchObject({
      total: 5,
      active: 5,
      invalid: 2,
      learners: 2,
    });
    expect(catalog.summary.missingAwards).toBeGreaterThanOrEqual(1);
    expect(catalog.rows.map((row) => row.code)).toEqual([
      "first_lesson",
      "streak_7",
      "answers_100",
      "broken",
      "bad_threshold",
    ]);
  });

  it("never counts missing awards for inactive badges", () => {
    const inactive = [
      { ...definitions[0]!, active: false },
    ];
    const catalog = auditBadgeCatalog(inactive, users);
    expect(catalog.rows[0]!.eligibleNowCount).toBe(1);
    expect(catalog.rows[0]!.missingAwardCount).toBe(0);
    expect(catalog.summary.active).toBe(0);
  });
});
