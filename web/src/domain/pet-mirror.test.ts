import { describe, expect, it } from "vitest";
import {
  PET_MIRROR_CAVEAT,
  buildPetLearningMirror,
  type PetMirrorFacts,
} from "./pet-mirror";

const base: PetMirrorFacts = {
  lessonsCompleted: 0,
  activeDays: 0,
  answers: 0,
  correctAnswers: 0,
  currentStreak: 0,
  weakLesson: null,
  secureLessonTitle: null,
  calibrationTone: "none",
  personalRules: 0,
};

describe("buildPetLearningMirror", () => {
  it("starts with the new tone when there is no activity", () => {
    const mirror = buildPetLearningMirror(base);
    expect(mirror.tone).toBe("new");
    expect(mirror.facts).toHaveLength(4);
    expect(mirror.headline.length).toBeGreaterThan(0);
    expect(mirror.message.length).toBeGreaterThan(0);
  });

  it("is curious about a weak lesson when recent accuracy is low", () => {
    const mirror = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 2,
      answers: 6,
      correctAnswers: 3,
      activeDays: 3,
      weakLesson: { title: "کش آفلاین", accuracy: 50, answers: 6 },
    });
    expect(mirror.tone).toBe("curious");
    expect(mirror.headline).toContain("کش آفلاین");
    expect(mirror.message).toContain("قفل");
  });

  it("ignores weakLessons with too few answers or decent accuracy", () => {
    const tooFew = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 1,
      answers: 2,
      correctAnswers: 1,
      weakLesson: { title: "کش آفلاین", accuracy: 50, answers: 2 },
    });
    expect(tooFew.tone).toBe("steady");

    const decent = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 1,
      answers: 10,
      correctAnswers: 8,
      weakLesson: { title: "کش آفلاین", accuracy: 80, answers: 10 },
    });
    expect(decent.tone).toBe("steady");
  });

  it("is proud about a secure lesson or a three-day streak", () => {
    const secure = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 1,
      answers: 4,
      correctAnswers: 4,
      secureLessonTitle: "مبانی کش",
    });
    expect(secure.tone).toBe("proud");
    expect(secure.headline).toContain("مبانی کش");

    const streak = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 1,
      answers: 4,
      correctAnswers: 4,
      currentStreak: 3,
    });
    expect(streak.tone).toBe("proud");
  });

  it("stays steady and can note calibration without labeling", () => {
    const mirror = buildPetLearningMirror({
      ...base,
      lessonsCompleted: 2,
      answers: 10,
      correctAnswers: 8,
      activeDays: 4,
      calibrationTone: "overconfident",
      personalRules: 2,
    });
    expect(mirror.tone).toBe("steady");
    expect(mirror.message).toContain("دلیل مخالف");
    expect(mirror.facts.find((fact) => fact.label === "قانون شخصی")?.value).toBe("۲");
  });

  it("never reports negative numbers", () => {
    const mirror = buildPetLearningMirror({
      ...base,
      lessonsCompleted: -5,
      answers: -2,
      correctAnswers: -1,
      activeDays: -3,
      currentStreak: -1,
      personalRules: -2,
    });
    expect(mirror.tone).toBe("new");
    expect(mirror.facts.map((fact) => fact.value)).toEqual(["۰", "—", "۰", "۰"]);
  });

  it("describes the mirror as read-only", () => {
    expect(PET_MIRROR_CAVEAT).toContain("XP");
    expect(PET_MIRROR_CAVEAT).toContain("قفل");
  });
});
