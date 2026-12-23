import { describe, expect, it } from "vitest";
import {
  PET_ACTIVITY_LABEL,
  PET_BOND_XP,
  PET_BUBBLE_COOLDOWN_MS,
  PET_IDLE_ACTIONS,
  bubbleEventFor,
  canShowBubble,
  hashSeed,
  isQuietHour,
  petBondXpFor,
  petMoodFor,
  pickIdleAction,
  pickReaction,
  type PetReactionCandidate,
} from "./pet";

describe("petBondXpFor", () => {
  it("pays a small, stage-based bonus and never more than five XP", () => {
    expect(petBondXpFor("BABY")).toBe(0);
    expect(petBondXpFor("SMALL")).toBe(1);
    expect(petBondXpFor("TEEN")).toBe(2);
    expect(petBondXpFor("ADULT")).toBe(3);
    expect(petBondXpFor("MASTER")).toBe(5);
    expect(Math.max(...Object.values(PET_BOND_XP))).toBe(5);
  });
});

describe("isQuietHour", () => {
  it("handles a normal daytime window", () => {
    expect(isQuietHour(9, 8, 12)).toBe(true);
    expect(isQuietHour(12, 8, 12)).toBe(false);
    expect(isQuietHour(7, 8, 12)).toBe(false);
  });

  it("wraps midnight for the default 22–8 window", () => {
    expect(isQuietHour(22, 22, 8)).toBe(true);
    expect(isQuietHour(23, 22, 8)).toBe(true);
    expect(isQuietHour(0, 22, 8)).toBe(true);
    expect(isQuietHour(7, 22, 8)).toBe(true);
    expect(isQuietHour(8, 22, 8)).toBe(false);
    expect(isQuietHour(21, 22, 8)).toBe(false);
  });

  it("never treats an empty or invalid window as quiet", () => {
    expect(isQuietHour(22, 22, 22)).toBe(false);
    expect(isQuietHour(-1, 22, 8)).toBe(false);
    expect(isQuietHour(24, 22, 8)).toBe(false);
  });
});

describe("canShowBubble", () => {
  const now = new Date("2026-12-10T09:00:00.000Z");

  it("allows the first bubble", () => {
    expect(canShowBubble(now, null)).toBe(true);
  });

  it("enforces the ten-minute cooldown", () => {
    const nineMinutesAgo = new Date(now.getTime() - 9 * 60 * 1000);
    expect(canShowBubble(now, nineMinutesAgo)).toBe(false);
    expect(
      canShowBubble(now, new Date(now.getTime() - PET_BUBBLE_COOLDOWN_MS)),
    ).toBe(true);
  });

  it("also enforces the three-minute minimum gap", () => {
    const twoMinutesAgo = new Date(now.getTime() - 2 * 60 * 1000);
    expect(canShowBubble(now, twoMinutesAgo)).toBe(false);
  });
});

describe("bubbleEventFor", () => {
  it("prefers a completed quest, then a lesson, then a greeting", () => {
    expect(
      bubbleEventFor({ questsCompletedToday: 1, lessonsCompletedToday: 2 }),
    ).toBe("QUEST_COMPLETED");
    expect(
      bubbleEventFor({ questsCompletedToday: 0, lessonsCompletedToday: 2 }),
    ).toBe("LESSON_COMPLETED");
    expect(
      bubbleEventFor({ questsCompletedToday: 0, lessonsCompletedToday: 0 }),
    ).toBe("GREETING");
  });
});

describe("pickReaction", () => {
  const reactions: PetReactionCandidate[] = [
    { code: "a", event: "GREETING", weight: 3, text: "سلام" },
    { code: "b", event: "GREETING", weight: 1, text: "خوش آمدی" },
    { code: "c", event: "CARE", weight: 1, text: "نوازش" },
  ];

  it("is deterministic for the same seed", () => {
    const first = pickReaction({ reactions, event: "GREETING", seed: "user:1" });
    const second = pickReaction({ reactions, event: "GREETING", seed: "user:1" });
    expect(first?.code).toBe(second?.code);
    expect(first).not.toBeNull();
  });

  it("only returns rows for the requested event", () => {
    const picked = pickReaction({ reactions, event: "CARE", seed: 0 });
    expect(picked?.code).toBe("c");
  });

  it("avoids repeating the last reaction when an alternative exists", () => {
    const picked = pickReaction({
      reactions,
      event: "GREETING",
      seed: 0,
      lastCode: "a",
    });
    expect(picked?.code).toBe("b");
  });

  it("falls back to a greeting when the event has no rows", () => {
    const picked = pickReaction({
      reactions,
      event: "QUEST_COMPLETED",
      seed: 0,
    });
    expect(picked?.event).toBe("GREETING");
  });

  it("returns null when there is nothing to say", () => {
    expect(
      pickReaction({ reactions: [], event: "GREETING", seed: 0 }),
    ).toBeNull();
  });

  it("uses a stable hash for string seeds", () => {
    expect(hashSeed("abc")).toBe(hashSeed("abc"));
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
  });
});

describe("petMoodFor", () => {
  const base = {
    hour: 12,
    quiet: false,
    lessonsToday: 0,
    streak: 0,
    active: true,
  };

  it("sleeps during quiet hours and at night", () => {
    expect(petMoodFor({ ...base, quiet: true })).toBe("sleepy");
    expect(petMoodFor({ ...base, hour: 23 })).toBe("sleepy");
    expect(petMoodFor({ ...base, hour: 6 })).toBe("sleepy");
  });

  it("prefers a proud mood for a streak, then today's lessons", () => {
    expect(petMoodFor({ ...base, streak: 3, lessonsToday: 1 })).toBe("proud");
    expect(petMoodFor({ ...base, lessonsToday: 1 })).toBe("cheerful");
    expect(petMoodFor({ ...base })).toBe("curious");
    expect(petMoodFor({ ...base, active: false })).toBe("calm");
  });
});

describe("pickIdleAction", () => {
  it("is deterministic and only returns known actions", () => {
    const first = pickIdleAction("same-seed", "cheerful");
    expect(pickIdleAction("same-seed", "cheerful")).toBe(first);
    expect(PET_IDLE_ACTIONS).toContain(first);

    for (const mood of ["cheerful", "curious", "sleepy", "proud", "calm"] as const) {
      for (let seed = 0; seed < 12; seed += 1) {
        expect(PET_IDLE_ACTIONS).toContain(pickIdleAction(seed, mood));
      }
    }
  });

  it("lets a sleepy pet nap and labels every ambient action", () => {
    expect(pickIdleAction(0, "sleepy")).toBe("nap");
    for (const action of PET_IDLE_ACTIONS) {
      expect(PET_ACTIVITY_LABEL[action].length).toBeGreaterThan(0);
    }
  });
});
