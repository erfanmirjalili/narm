import { describe, expect, it } from "vitest";
import {
  COMPANION_ACCESSORIES,
  COMPANION_GROWTH,
  companionAbsenceFor,
  companionAccessoryFor,
  companionAdoptionMemory,
  companionCaseClosedMemory,
  companionCelebrationFor,
  companionDailyGrowth,
  companionDayRawGrowth,
  companionGrowthFor,
  companionLessonMemory,
  companionPersonalityFor,
  companionQuestMemory,
  companionReviewMemory,
  companionStageFor,
  companionStageProgressFor,
  isCompanionAccessoryKey,
  isCompanionAccessoryUnlocked,
  isCompanionStage,
  isValidPetName,
  normalizePetName,
  pickCompanionDailyWish,
  recentCompanionMemories,
  sortCompanionMemories,
  unlockedCompanionAccessories,
  type CompanionGrowthDayInput,
} from "./companion";

const emptyDay: CompanionGrowthDayInput = {
  lessons: 0,
  quests: 0,
  closedCases: 0,
  learningDay: false,
};

describe("companion growth", () => {
  it("rewards lessons, quests, closed cases and a learning day", () => {
    expect(
      companionDayRawGrowth({
        lessons: 1,
        quests: 1,
        closedCases: 1,
        learningDay: true,
      }),
    ).toBe(
      COMPANION_GROWTH.lesson +
        COMPANION_GROWTH.quest +
        COMPANION_GROWTH.closedCase +
        COMPANION_GROWTH.learningDay,
    );
  });

  it("caps each event category separately before capping the day", () => {
    const raw = companionDayRawGrowth({
      lessons: 50,
      quests: 50,
      closedCases: 50,
      learningDay: true,
    });
    expect(raw).toBeGreaterThan(COMPANION_GROWTH.dailyCap);
    expect(
      companionDailyGrowth({
        lessons: 50,
        quests: 50,
        closedCases: 50,
        learningDay: true,
      }),
    ).toBe(COMPANION_GROWTH.dailyCap);
  });

  it("never farms growth by repeating the same day's events", () => {
    const once = companionDailyGrowth({
      lessons: 2,
      quests: 1,
      closedCases: 0,
      learningDay: true,
    });
    const many = companionDailyGrowth({
      lessons: 200,
      quests: 200,
      closedCases: 200,
      learningDay: true,
    });
    expect(once).toBe(
      2 * COMPANION_GROWTH.lesson +
        COMPANION_GROWTH.quest +
        COMPANION_GROWTH.learningDay,
    );
    expect(many).toBe(COMPANION_GROWTH.dailyCap);
  });

  it("ignores negative, fractional and non-finite counts", () => {
    expect(companionDailyGrowth({ ...emptyDay, lessons: -5 })).toBe(0);
    expect(
      companionDailyGrowth({ ...emptyDay, lessons: 1.9, quests: 0.9 }),
    ).toBe(COMPANION_GROWTH.lesson);
    expect(
      companionDailyGrowth({ ...emptyDay, lessons: Number.NaN }),
    ).toBe(0);
  });

  it("sums capped days across history", () => {
    const days = [
      { lessons: 10, quests: 10, closedCases: 10, learningDay: true },
      { lessons: 1, quests: 0, closedCases: 0, learningDay: true },
    ];
    expect(companionGrowthFor(days)).toBe(
      COMPANION_GROWTH.dailyCap + COMPANION_GROWTH.lesson + COMPANION_GROWTH.learningDay,
    );
  });
});

describe("companion stages", () => {
  it("maps growth to four active stages at fixed thresholds", () => {
    expect(companionStageFor(0)).toBe("BABY");
    expect(companionStageFor(29)).toBe("BABY");
    expect(companionStageFor(30)).toBe("SMALL");
    expect(companionStageFor(89)).toBe("SMALL");
    expect(companionStageFor(90)).toBe("TEEN");
    expect(companionStageFor(199)).toBe("TEEN");
    expect(companionStageFor(200)).toBe("ADULT");
    expect(companionStageFor(10_000)).toBe("ADULT");
    expect(companionStageFor(-10)).toBe("BABY");
  });

  it("reports remaining growth and progress inside the stage", () => {
    expect(companionStageProgressFor(0)).toEqual({
      stage: "BABY",
      nextStage: "SMALL",
      remaining: 30,
      percent: 0,
    });
    expect(companionStageProgressFor(15)).toEqual({
      stage: "BABY",
      nextStage: "SMALL",
      remaining: 15,
      percent: 50,
    });
    expect(companionStageProgressFor(90).stage).toBe("TEEN");
    expect(companionStageProgressFor(90).nextStage).toBe("ADULT");
    expect(companionStageProgressFor(200)).toEqual({
      stage: "ADULT",
      nextStage: null,
      remaining: 0,
      percent: 100,
    });
  });

  it("recognises only the four active companion stages", () => {
    expect(isCompanionStage("BABY")).toBe(true);
    expect(isCompanionStage("ADULT")).toBe(true);
    expect(isCompanionStage("MASTER")).toBe(false);
    expect(isCompanionStage(undefined)).toBe(false);
  });
});

describe("companion name", () => {
  it("normalizes surrounding and repeated whitespace", () => {
    expect(normalizePetName("  نارنج   زرین  ")).toBe("نارنج زرین");
  });

  it("accepts Persian, Latin and mixed names with common punctuation", () => {
    expect(isValidPetName("نارنج")).toBe(true);
    expect(isValidPetName("Mochi")).toBe(true);
    expect(isValidPetName("پتِ من")).toBe(true);
    expect(isValidPetName("Luna-2")).toBe(true);
    expect(isValidPetName("می‌خوام")).toBe(true);
  });

  it("rejects empty, too short, too long, symbol-only and control names", () => {
    expect(isValidPetName("")).toBe(false);
    expect(isValidPetName("ن")).toBe(false);
    expect(isValidPetName("a".repeat(21))).toBe(false);
    expect(isValidPetName("1234")).toBe(false);
    expect(isValidPetName("😺")).toBe(false);
    expect(isValidPetName("<script>")).toBe(false);
    expect(isValidPetName("\u0000\u0001")).toBe(false);
    expect(normalizePetName("a\u0000b")).toBe("ab");
  });
});

describe("study-driven personality", () => {
  const base = {
    activeDays: 0,
    currentStreak: 0,
    completedLessons: 0,
    completedQuests: 0,
    closedCases: 0,
    reviewSessions: 0,
    distinctLessons: 0,
  };

  it("returns the gentle steady default with no activity", () => {
    expect(companionPersonalityFor(base)).toBe("steady");
  });

  it("derives each branch from its matching study habits", () => {
    expect(companionPersonalityFor({ ...base, activeDays: 4 })).toBe("steady");
    expect(
      companionPersonalityFor({ ...base, reviewSessions: 2, distinctLessons: 2 }),
    ).toBe("curious");
    expect(companionPersonalityFor({ ...base, closedCases: 2 })).toBe("brave");
    expect(
      companionPersonalityFor({ ...base, completedLessons: 5, completedQuests: 2 }),
    ).toBe("adventurous");
  });

  it("is deterministic when branches tie", () => {
    const tied = companionPersonalityFor({
      ...base,
      activeDays: 1,
      currentStreak: 2,
      reviewSessions: 1,
      distinctLessons: 1,
    });
    expect(tied).toBe("steady");
    expect(
      companionPersonalityFor({ ...base, activeDays: 1, currentStreak: 2 }),
    ).toBe("steady");
  });
});

describe("daily wish", () => {
  const input = {
    dueReviews: 0,
    pendingQuests: [] as { title: string; href: string }[],
    weakLesson: null as { title: string; href: string } | null,
    lessonsToday: 0,
    seed: "user:2026-12-10",
  };

  it("prefers due reviews, then quests, then a weak lesson", () => {
    expect(
      pickCompanionDailyWish({
        ...input,
        dueReviews: 3,
        pendingQuests: [{ title: "کوئست", href: "/q" }],
        weakLesson: { title: "درس سخت", href: "/w" },
      }).kind,
    ).toBe("review");
    expect(
      pickCompanionDailyWish({
        ...input,
        pendingQuests: [{ title: "کوئست", href: "/q" }],
        weakLesson: { title: "درس سخت", href: "/w" },
      }),
    ).toMatchObject({ kind: "quest", href: "/q" });
    expect(
      pickCompanionDailyWish({
        ...input,
        weakLesson: { title: "درس سخت", href: "/w" },
      }),
    ).toMatchObject({ kind: "weak_lesson", href: "/w" });
  });

  it("invites a fresh lesson only when nothing was studied today", () => {
    expect(
      pickCompanionDailyWish({ ...input, lessonsToday: 0 }).kind,
    ).toBe("lesson");
    expect(
      pickCompanionDailyWish({ ...input, lessonsToday: 2 }).kind,
    ).toBe("rest");
  });

  it("is deterministic for the same day's seed and uses Persian digits", () => {
    const quests = [
      { title: "اول", href: "/1" },
      { title: "دوم", href: "/2" },
      { title: "سوم", href: "/3" },
    ];
    const first = pickCompanionDailyWish({
      ...input,
      dueReviews: 4,
      pendingQuests: quests,
    });
    const second = pickCompanionDailyWish({
      ...input,
      dueReviews: 4,
      pendingQuests: quests,
    });
    expect(first).toEqual(second);
    expect(first.detail).toContain("۴");

    const a = pickCompanionDailyWish({ ...input, pendingQuests: quests, seed: "s1" });
    const b = pickCompanionDailyWish({ ...input, pendingQuests: quests, seed: "s1" });
    expect(a).toEqual(b);
  });

  it("skips blank quest titles", () => {
    expect(
      pickCompanionDailyWish({
        ...input,
        pendingQuests: [{ title: "   ", href: "/blank" }],
      }).kind,
    ).toBe("lesson");
  });
});

describe("optional milestone keepsakes", () => {
  it("unlocks accessories by growth stage without gating anything else", () => {
    expect(unlockedCompanionAccessories("BABY")).toEqual([]);
    expect(unlockedCompanionAccessories("SMALL")).toEqual(["bookmark"]);
    expect(unlockedCompanionAccessories("TEEN")).toEqual(["bookmark", "scarf"]);
    expect(unlockedCompanionAccessories("ADULT")).toEqual(
      COMPANION_ACCESSORIES.map((item) => item.key),
    );
  });

  it("checks individual keys and rejects unknown ones", () => {
    expect(isCompanionAccessoryUnlocked("bookmark", "BABY")).toBe(false);
    expect(isCompanionAccessoryUnlocked("bookmark", "SMALL")).toBe(true);
    expect(isCompanionAccessoryUnlocked("scarf", "TEEN")).toBe(true);
    expect(isCompanionAccessoryUnlocked("lamp", "TEEN")).toBe(false);
    expect(isCompanionAccessoryKey("lamp")).toBe(true);
    expect(isCompanionAccessoryKey("hat")).toBe(false);
    expect(companionAccessoryFor("hat")).toBeNull();
    expect(companionAccessoryFor(null)).toBeNull();
  });
});

describe("shared memories", () => {
  it("sorts newest first and breaks ties by id for stability", () => {
    const memories = [
      { id: "a", occurredAt: "2026-12-10T10:00:00.000Z" },
      { id: "c", occurredAt: "2026-12-10T12:00:00.000Z" },
      { id: "b", occurredAt: "2026-12-10T10:00:00.000Z" },
    ];
    expect(sortCompanionMemories(memories).map((item) => item.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
    expect(recentCompanionMemories(memories, 2).map((item) => item.id)).toEqual([
      "c",
      "b",
    ]);
    expect(recentCompanionMemories(memories, 0)).toEqual([]);
  });

  it("builds stable memory drafts from learning events", () => {
    const at = new Date("2026-12-10T10:00:00.000Z");
    const adoption = companionAdoptionMemory({
      userId: "u1",
      name: "نارنج",
      speciesLabel: "گربه",
      occurredAt: at,
    });
    expect(adoption).toMatchObject({
      eventKey: "adoption:u1",
      kind: "ADOPTION",
      occurredAt: at,
    });
    expect(adoption.title).toContain("نارنج");

    const lesson = companionLessonMemory({
      userId: "u1",
      attemptId: "att1",
      lessonTitle: "کسرها",
      score: 2,
      maxScore: 3,
      occurredAt: at,
    });
    expect(lesson.eventKey).toBe("lesson:att1");
    expect(lesson.kind).toBe("LESSON");
    expect(lesson.detail).toContain("۲");
    expect(lesson.detail).toContain("۳");

    const quest = companionQuestMemory({
      questId: "a:1",
      title: "کوئست امروز",
      occurredAt: at,
    });
    expect(quest.eventKey).toBe("quest:a:1");
    expect(quest.kind).toBe("QUEST");
    expect(quest.title).toContain("کوئست");

    const review = companionReviewMemory({
      reviewSessionId: "r1",
      correct: 2,
      total: 4,
      occurredAt: at,
    });
    expect(review.eventKey).toBe("review:r1");
    expect(review.kind).toBe("REVIEW");
    expect(review.detail).toContain("۴");

    const closed = companionCaseClosedMemory({
      caseId: "c1",
      prompt: "چرا جمع کسرها مخرج را تغییر می‌دهد؟",
      occurredAt: at,
    });
    expect(closed.eventKey).toBe("case:c1");
    expect(closed.kind).toBe("CASE_CLOSED");
    expect(closed.detail).toContain("جمع کسرها");
  });
});

describe("gentle absence", () => {
  const now = new Date("2026-12-20T09:00:00.000Z");

  it("is warm and not resting on the same day or with no history", () => {
    expect(companionAbsenceFor(null, now, "Asia/Tehran")).toMatchObject({
      daysAway: 0,
      resting: false,
    });
    expect(
      companionAbsenceFor(new Date("2026-12-20T00:00:00.000Z"), now, "Asia/Tehran"),
    ).toMatchObject({ daysAway: 0, resting: false });
  });

  it("notes short gaps without punishment", () => {
    const short = companionAbsenceFor(
      new Date("2026-12-18T00:00:00.000Z"),
      now,
      "Asia/Tehran",
    );
    expect(short.daysAway).toBe(2);
    expect(short.resting).toBe(false);
    expect(short.greeting).toContain("خوش برگشتی");
  });

  it("lets the companion nap after three quiet days and greets on return", () => {
    const long = companionAbsenceFor(
      new Date("2026-12-16T00:00:00.000Z"),
      now,
      "Asia/Tehran",
    );
    expect(long.daysAway).toBe(4);
    expect(long.resting).toBe(true);
    expect(long.note).toContain("استراحت");
    expect(long.greeting).toContain("خوش برگشتی");
    // No decay/hunger/guilt language: growth and memories never regress.
    expect(long.note).not.toContain("گرسنه");
    expect(long.note).not.toContain("از بین");
  });
});

describe("quiz celebration", () => {
  it("derives deterministic, kind copy from the name and score", () => {
    const perfect = companionCelebrationFor({
      name: "نارنج",
      score: 3,
      maxScore: 3,
    });
    expect(perfect).toEqual({
      title: "Wowwwww!",
      message: "عالی بودی!",
      perfect: true,
    });
    expect(
      companionCelebrationFor({ name: " نارنج ", score: 3, maxScore: 3 }),
    ).toEqual(perfect);

    const good = companionCelebrationFor({
      name: "نارنج",
      score: 2,
      maxScore: 3,
    });
    expect(good.perfect).toBe(false);
    expect(good.title).toBe("خوب بود!");
    expect(good.message).toBe("آفرین! ادامه بده!");
    expect(good.message).not.toContain("نارنج");

    const shaky = companionCelebrationFor({
      name: "نارنج",
      score: 1,
      maxScore: 3,
    });
    expect(shaky.perfect).toBe(false);
    expect(shaky.title).toBe("اشکالی نداره!");
    expect(shaky.message).toBe("دفعه بعد بیشتر تلاش کن!");
    // Direct, first/second-person pet speech without the pet name or narration.
    expect(shaky.message).not.toContain("نارنج");
    expect(good.message).not.toContain("ذوق کرده");
    expect(shaky.message).not.toContain("کنارت بود");
    // Encouraging only: no shame, punishment or XP/access promise.
    expect(shaky.message).not.toContain("XP");
  });

  it("clamps odd score inputs and never injects a name into the speech", () => {
    const clamped = companionCelebrationFor({
      name: "!!!",
      score: 99,
      maxScore: 2,
    });
    expect(clamped.perfect).toBe(true);
    expect(clamped.message).toBe("عالی بودی!");

    const empty = companionCelebrationFor({
      name: "",
      score: Number.NaN,
      maxScore: 0,
    });
    expect(empty.perfect).toBe(false);
    expect(empty.message).toBe("دفعه بعد بیشتر تلاش کن!");
  });
});
