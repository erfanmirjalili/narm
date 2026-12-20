import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { RULES } from "@/domain/gamification/rules";
import { awardXp, type AwardXpInput } from "./xp";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-19T10:00:00.000Z");
const nextDay = new Date("2026-12-20T10:00:00.000Z");

const emails = {
  duplicate: `xp-dup-${suffix}@narm.test`,
  b295: `xp-295-${suffix}@narm.test`,
  b299: `xp-299-${suffix}@narm.test`,
  b300: `xp-300-${suffix}@narm.test`,
  reset: `xp-reset-${suffix}@narm.test`,
};

describe.skipIf(!hasDatabase)("awardXp (integration)", () => {
  const ids: Record<keyof typeof emails, string> = {
    duplicate: "",
    b295: "",
    b299: "",
    b300: "",
    reset: "",
  };

  async function runAward(input: Omit<AwardXpInput, "userId"> & { userId: string }) {
    return prisma.$transaction((tx) => awardXp(tx, input));
  }

  beforeAll(async () => {
    for (const [key, email] of Object.entries(emails) as [
      keyof typeof emails,
      string,
    ][]) {
      const user = await prisma.user.create({
        data: { email, name: `XP ${key}` },
        select: { id: true },
      });
      ids[key] = user.id;
    }

    for (const [key, amount] of [
      ["b295", 295],
      ["b299", 299],
      ["b300", 300],
      ["reset", 300],
    ] as const) {
      await prisma.xpEvent.create({
        data: {
          userId: ids[key],
          amount,
          reason: "test_seed",
          sourceId: "seed",
          createdAt: now,
        },
      });
    }
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.$disconnect();
  });

  it("pays a new event once and replays duplicates without a second row", async () => {
    const first = await runAward({
      userId: ids.duplicate,
      reason: "case_closed",
      sourceId: "q-dup",
      rawAmount: 12,
      now,
    });
    expect(first).toMatchObject({
      raw: 12,
      paid: 12,
      capped: false,
      duplicate: false,
      usedToday: 0,
      remainingBefore: RULES.dailyXpCap,
    });

    const replay = await runAward({
      userId: ids.duplicate,
      reason: "case_closed",
      sourceId: "q-dup",
      rawAmount: 12,
      now,
    });
    expect(replay).toMatchObject({
      raw: 12,
      paid: 0,
      capped: false,
      duplicate: true,
    });

    const events = await prisma.xpEvent.findMany({
      where: { userId: ids.duplicate, reason: "case_closed" },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.amount).toBe(12);
  });

  it("allows a different source id in the same day", async () => {
    const other = await runAward({
      userId: ids.duplicate,
      reason: "case_closed",
      sourceId: "q-dup-2",
      rawAmount: 12,
      now,
    });
    expect(other.paid).toBe(12);
    const total = await prisma.xpEvent.aggregate({
      where: { userId: ids.duplicate },
      _sum: { amount: true },
    });
    expect(total._sum.amount).toBe(24);
  });

  it("at 295 used XP, pays 5 of 12 and marks the payout capped", async () => {
    const result = await runAward({
      userId: ids.b295,
      reason: "case_closed",
      sourceId: "q-295",
      rawAmount: 12,
      now,
    });
    expect(result).toEqual({
      raw: 12,
      paid: 5,
      capped: true,
      duplicate: false,
      usedToday: 295,
      remainingBefore: 5,
    });

    const event = await prisma.xpEvent.findUnique({
      where: {
        userId_reason_sourceId: {
          userId: ids.b295,
          reason: "case_closed",
          sourceId: "q-295",
        },
      },
    });
    expect(event?.amount).toBe(5);

    const total = await prisma.xpEvent.aggregate({
      where: { userId: ids.b295 },
      _sum: { amount: true },
    });
    expect(total._sum.amount).toBe(RULES.dailyXpCap);
  });

  it("at 299 used XP, pays 1 of 12 and marks the payout capped", async () => {
    const result = await runAward({
      userId: ids.b299,
      reason: "case_closed",
      sourceId: "q-299",
      rawAmount: 12,
      now,
    });
    expect(result).toEqual({
      raw: 12,
      paid: 1,
      capped: true,
      duplicate: false,
      usedToday: 299,
      remainingBefore: 1,
    });
    const restored = await prisma.xpEvent.findFirst({
      where: {
        userId: ids.b299,
        reason: "case_closed",
        sourceId: "q-299",
      },
    });
    expect(restored?.amount).toBe(1);
  });

  it("at 300 used XP, pays 0, marks capped and writes no new ledger row", async () => {
    const result = await runAward({
      userId: ids.b300,
      reason: "case_closed",
      sourceId: "q-300",
      rawAmount: 12,
      now,
    });
    expect(result).toEqual({
      raw: 12,
      paid: 0,
      capped: true,
      duplicate: false,
      usedToday: 300,
      remainingBefore: 0,
    });
    const rows = await prisma.xpEvent.findMany({
      where: { userId: ids.b300, reason: "case_closed" },
    });
    expect(rows).toHaveLength(0);
    const total = await prisma.xpEvent.aggregate({
      where: { userId: ids.b300 },
      _sum: { amount: true },
    });
    expect(total._sum.amount).toBe(300);

    // A second attempt that day stays at zero and remains capped.
    const again = await runAward({
      userId: ids.b300,
      reason: "case_closed",
      sourceId: "q-300-b",
      rawAmount: 12,
      now,
    });
    expect(again.paid).toBe(0);
    expect(again.capped).toBe(true);
  });

  it("does not carry a capped day into the next local day", async () => {
    const next = await runAward({
      userId: ids.reset,
      reason: "case_closed",
      sourceId: "q-next-day",
      rawAmount: 12,
      now: nextDay,
    });
    expect(next).toMatchObject({
      paid: 12,
      capped: false,
      usedToday: 0,
      remainingBefore: RULES.dailyXpCap,
    });
  });

  it("never writes a ledger row for a zero raw amount", async () => {
    const result = await runAward({
      userId: ids.reset,
      reason: "case_closed",
      sourceId: "q-zero",
      rawAmount: 0,
      now: nextDay,
    });
    expect(result.paid).toBe(0);
    expect(result.duplicate).toBe(false);
    const row = await prisma.xpEvent.findUnique({
      where: {
        userId_reason_sourceId: {
          userId: ids.reset,
          reason: "case_closed",
          sourceId: "q-zero",
        },
      },
    });
    expect(row).toBeNull();
  });

  it("rejects an unknown user", async () => {
    await expect(
      runAward({
        userId: `missing-${suffix}`,
        reason: "case_closed",
        sourceId: "q-missing",
        rawAmount: 12,
        now,
      }),
    ).rejects.toThrow("awardXp: user not found");
  });
});
