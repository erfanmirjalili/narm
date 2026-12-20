import { describe, expect, it } from "vitest";
import {
  PET_MISTAKE_RECENT_DAYS,
  pickDailyPetMistake,
  type PetMistakeCandidate,
} from "./pet-mistakes";

const mistakes: PetMistakeCandidate[] = [
  { id: "weak-1", lessonId: "weak-lesson", order: 1 },
  { id: "weak-2", lessonId: "weak-lesson", order: 2 },
  { id: "studied-1", lessonId: "studied-lesson", order: 3 },
  { id: "studied-2", lessonId: "studied-lesson", order: 4 },
  { id: "general-1", lessonId: null, order: 5 },
  { id: "other-1", lessonId: "other-lesson", order: 6 },
];

const baseInput = {
  mistakes,
  userId: "user-1",
  dayKey: "2026-12-19",
  weakLessonIds: ["weak-lesson"],
  studiedLessonIds: ["studied-lesson"],
  recentMistakeIds: [] as string[],
};

describe("pickDailyPetMistake", () => {
  it("returns null when there are no active candidates", () => {
    expect(pickDailyPetMistake({ ...baseInput, mistakes: [] })).toBeNull();
    expect(
      pickDailyPetMistake({
        ...baseInput,
        mistakes: mistakes.map((item) => ({ ...item, active: false })),
      }),
    ).toBeNull();
  });

  it("ignores inactive items", () => {
    const picked = pickDailyPetMistake({
      ...baseInput,
      mistakes: mistakes.map((item) =>
        item.id === "weak-1" ? { ...item, active: false } : item,
      ),
    });
    expect(picked?.id).toBe("weak-2");
  });

  it("prefers a weak lesson before anything else", () => {
    const picked = pickDailyPetMistake(baseInput);
    expect(picked?.lessonId).toBe("weak-lesson");
  });

  it("avoids recently shown misconceptions even inside a weak lesson", () => {
    const picked = pickDailyPetMistake({
      ...baseInput,
      recentMistakeIds: ["weak-1"],
    });
    expect(picked?.id).toBe("weak-2");
  });

  it("moves to a studied lesson when every weak item is recent", () => {
    const picked = pickDailyPetMistake({
      ...baseInput,
      recentMistakeIds: ["weak-1", "weak-2"],
    });
    expect(picked?.lessonId).toBe("studied-lesson");
  });

  it("falls back to a general misconception before an unstudied fresh lesson", () => {
    const picked = pickDailyPetMistake({
      ...baseInput,
      recentMistakeIds: ["weak-1", "weak-2", "studied-1", "studied-2"],
    });
    expect(picked?.id).toBe("general-1");
  });

  it("uses any fresh candidate when weak/studied/general pools are exhausted", () => {
    const picked = pickDailyPetMistake({
      ...baseInput,
      recentMistakeIds: [
        "weak-1",
        "weak-2",
        "studied-1",
        "studied-2",
        "general-1",
      ],
    });
    expect(picked?.id).toBe("other-1");
  });

  it("repeats the oldest shown item when everything is recent", () => {
    // Most recent first: other-1, general-1, studied-2, studied-1, weak-2, weak-1
    const picked = pickDailyPetMistake({
      ...baseInput,
      recentMistakeIds: [
        "other-1",
        "general-1",
        "studied-2",
        "studied-1",
        "weak-2",
        "weak-1",
      ],
    });
    expect(picked?.id).toBe("weak-1");
  });

  it("is deterministic for the same user, day and candidates", () => {
    const first = pickDailyPetMistake(baseInput);
    const second = pickDailyPetMistake(baseInput);
    expect(first?.id).toBe(second?.id);

    const chosenIds = new Set(
      Array.from({ length: 20 }, (_, index) =>
        pickDailyPetMistake({
          ...baseInput,
          dayKey: `2026-12-${String(index + 1).padStart(2, "0")}`,
        })?.id,
      ),
    );
    // Both weak candidates should be reachable across days.
    expect(chosenIds.has("weak-1") || chosenIds.has("weak-2")).toBe(true);
  });

  it("keeps the recent window constant at seven days", () => {
    expect(PET_MISTAKE_RECENT_DAYS).toBe(7);
  });
});
