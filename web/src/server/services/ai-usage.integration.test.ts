import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createRateLimitStore } from "@/domain/rate-limit";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  AI_SETTING_ID,
  DEFAULT_AI_QUOTA,
  type AiRuntimeSettings,
} from "@/domain/ai/quota";
import { checkAiQuota, getAiRuntimeSettings, recordAiUsage } from "@/server/ai/usage";
import {
  AiAdminError,
  getAiAdminSettings,
  getAiUsageOverview,
  restoreAiUser,
  suspendAiUser,
  updateAiSettings,
} from "./ai-usage";

/**
 * Integration tests for S4-A: the metered usage ledger and AI suspension.
 * Real PostgreSQL, but no provider is ever called.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = { target: "", admin: "", fresh: "" };
let previousSetting: Awaited<
  ReturnType<typeof prisma.aiSetting.findUnique>
> = null;

describe.skipIf(!hasDatabase)("AI usage ledger (integration)", () => {
  beforeAll(async () => {
    previousSetting = await prisma.aiSetting.findUnique({
      where: { id: AI_SETTING_ID },
    });

    const [target, admin, fresh] = await Promise.all([
      prisma.user.create({
        data: { email: `ai-usage-target-${suffix}@narm.test`, name: "Target" },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: `ai-usage-admin-${suffix}@narm.test`,
          name: "Admin",
          role: "ADMIN",
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `ai-usage-fresh-${suffix}@narm.test`, name: "Fresh" },
        select: { id: true },
      }),
    ]);

    ids.target = target.id;
    ids.admin = admin.id;
    ids.fresh = fresh.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    if (previousSetting) {
      await prisma.aiSetting.upsert({
        where: { id: AI_SETTING_ID },
        create: {
          id: AI_SETTING_ID,
          requestsPerMinute: previousSetting.requestsPerMinute,
          dailyTokenBudget: previousSetting.dailyTokenBudget,
          tutorEnabled: previousSetting.tutorEnabled,
          feedbackEnabled: previousSetting.feedbackEnabled,
          updatedById: previousSetting.updatedById,
        },
        update: {
          requestsPerMinute: previousSetting.requestsPerMinute,
          dailyTokenBudget: previousSetting.dailyTokenBudget,
          tutorEnabled: previousSetting.tutorEnabled,
          feedbackEnabled: previousSetting.feedbackEnabled,
          updatedById: previousSetting.updatedById,
        },
      });
    } else {
      await prisma.aiSetting.deleteMany({ where: { id: AI_SETTING_ID } });
    }

    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            `ai-usage-target-${suffix}@narm.test`,
            `ai-usage-admin-${suffix}@narm.test`,
            `ai-usage-fresh-${suffix}@narm.test`,
          ],
        },
      },
    });
    await prisma.$disconnect();
  });

  it("records tokens, latency and an estimated cost", async () => {
    const previousIn = process.env.LLM_PRICE_INPUT_PER_1M;
    const previousOut = process.env.LLM_PRICE_OUTPUT_PER_1M;
    process.env.LLM_PRICE_INPUT_PER_1M = "1";
    process.env.LLM_PRICE_OUTPUT_PER_1M = "2";

    try {
      await recordAiUsage({
        userId: ids.target,
        feature: "tutor",
        provider: "openai",
        model: `metered-${suffix}`,
        status: "OK",
        usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
        latencyMs: 1234,
        attempts: 1,
      });
    } finally {
      if (previousIn === undefined) delete process.env.LLM_PRICE_INPUT_PER_1M;
      else process.env.LLM_PRICE_INPUT_PER_1M = previousIn;

      if (previousOut === undefined) delete process.env.LLM_PRICE_OUTPUT_PER_1M;
      else process.env.LLM_PRICE_OUTPUT_PER_1M = previousOut;
    }

    const row = await prisma.aiUsageLog.findFirstOrThrow({
      where: { userId: ids.target, model: `metered-${suffix}` },
    });

    expect(row.feature).toBe("tutor");
    expect(row.status).toBe("OK");
    expect(row.promptTokens).toBe(100);
    expect(row.completionTokens).toBe(50);
    expect(row.totalTokens).toBe(150);
    expect(row.latencyMs).toBe(1234);
    expect(Number(row.costUsd)).toBeCloseTo(0.0002, 6);
  });

  it("allows a user under the daily budget", async () => {
    const decision = await checkAiQuota(ids.fresh, "tutor", {
      limits: { requestsPerMinute: 10, dailyTokenBudget: 100_000 },
      limiter: createRateLimitStore(),
    });

    expect(decision).toEqual({ allowed: true });
  });

  it("denies a user at the daily token budget", async () => {
    const decision = await checkAiQuota(ids.target, "tutor", {
      limits: { requestsPerMinute: 10, dailyTokenBudget: 100 },
      limiter: createRateLimitStore(),
    });

    expect(decision).toMatchObject({
      allowed: false,
      reason: "budget_exceeded",
    });
  });

  it("rate-limits metered requests per feature and user", async () => {
    const limiter = createRateLimitStore();
    const options = {
      limits: { requestsPerMinute: 1, dailyTokenBudget: 0 },
      limiter,
    };

    expect(await checkAiQuota(ids.fresh, "tutor", options)).toEqual({
      allowed: true,
    });

    const second = await checkAiQuota(ids.fresh, "tutor", options);
    expect(second).toMatchObject({ allowed: false, reason: "rate_limited" });
    if (!second.allowed) {
      expect(second.retryAfterMs).toBeGreaterThan(0);
    }

    // A different feature has its own counter.
    expect(await checkAiQuota(ids.fresh, "short_answer_feedback", options)).toEqual({
      allowed: true,
    });
  });

  it("suspends and restores metered AI with an audit trail", async () => {
    await suspendAiUser(
      { id: ids.admin, role: "ADMIN" },
      { userId: ids.target, reason: "مصرف غیرعادی در تست" },
    );

    const blocked = await checkAiQuota(ids.target, "tutor", {
      limits: { requestsPerMinute: 10, dailyTokenBudget: 0 },
      limiter: createRateLimitStore(),
    });
    expect(blocked).toMatchObject({ allowed: false, reason: "suspended" });

    const suspended = await prisma.user.findUniqueOrThrow({
      where: { id: ids.target },
      select: { aiBlockedAt: true, aiBlockReason: true },
    });
    expect(suspended.aiBlockedAt).not.toBeNull();
    expect(suspended.aiBlockReason).toBe("مصرف غیرعادی در تست");

    const audit = await prisma.auditLog.findFirst({
      where: {
        actorId: ids.admin,
        action: "AI_USER_SUSPENDED",
        targetId: ids.target,
      },
    });
    expect(audit).not.toBeNull();

    await restoreAiUser({ id: ids.admin, role: "ADMIN" }, ids.target);

    const restored = await checkAiQuota(ids.target, "tutor", {
      limits: { requestsPerMinute: 10, dailyTokenBudget: 0 },
      limiter: createRateLimitStore(),
    });
    expect(restored).toEqual({ allowed: true });
  });

  it("rejects suspension by a non-admin and of an admin account", async () => {
    await expect(
      suspendAiUser(
        { id: ids.fresh, role: "LEARNER" },
        { userId: ids.target, reason: "تلاش غیرمجاز" },
      ),
    ).rejects.toMatchObject({ name: "AiAdminError", code: "forbidden" });

    await expect(
      suspendAiUser(
        { id: ids.admin, role: "ADMIN" },
        { userId: ids.admin, reason: "محدودکردن خود" },
      ),
    ).rejects.toBeInstanceOf(AiAdminError);
  });

  it("updates global limits and kill switches with an audit row", async () => {
    const updated = await updateAiSettings(
      { id: ids.admin, role: "ADMIN" },
      {
        requestsPerMinute: "7",
        dailyTokenBudget: "5000",
        tutorEnabled: true,
        feedbackEnabled: false,
      },
    );

    const expected = {
      requestsPerMinute: 7,
      dailyTokenBudget: 5000,
      enabled: { tutor: true, short_answer_feedback: false },
    };
    expect(updated).toEqual(expected);

    expect(await getAiRuntimeSettings()).toEqual(expected);

    const view = await getAiAdminSettings();
    expect(view.persisted).toBe(true);
    expect(view.settings).toEqual(expected);
    expect(view.updatedByEmail).toBe(`ai-usage-admin-${suffix}@narm.test`);

    const audit = await prisma.auditLog.findFirst({
      where: {
        actorId: ids.admin,
        action: "AI_SETTINGS_UPDATED",
        targetId: AI_SETTING_ID,
      },
    });
    expect(audit).not.toBeNull();
  });

  it("rejects invalid settings and non-admin writers", async () => {
    const valid = {
      requestsPerMinute: "20",
      dailyTokenBudget: "1000",
      tutorEnabled: true,
      feedbackEnabled: true,
    };

    await expect(
      updateAiSettings({ id: ids.fresh, role: "LEARNER" }, valid),
    ).rejects.toMatchObject({ name: "AiAdminError", code: "forbidden" });

    await expect(
      updateAiSettings(
        { id: ids.admin, role: "ADMIN" },
        { ...valid, requestsPerMinute: "0" },
      ),
    ).rejects.toMatchObject({ name: "AiAdminError", code: "invalid" });

    await expect(
      updateAiSettings(
        { id: ids.admin, role: "ADMIN" },
        { ...valid, dailyTokenBudget: "10000001" },
      ),
    ).rejects.toMatchObject({ name: "AiAdminError", code: "invalid" });
  });

  it("denies a feature switched off before touching the rate limiter", async () => {
    const settings: AiRuntimeSettings = {
      ...DEFAULT_AI_QUOTA,
      enabled: { tutor: false, short_answer_feedback: true },
    };

    const tutorDecision = await checkAiQuota(ids.fresh, "tutor", {
      settings,
      limiter: createRateLimitStore(),
    });
    expect(tutorDecision).toMatchObject({ allowed: false, reason: "disabled" });

    const feedbackDecision = await checkAiQuota(
      ids.fresh,
      "short_answer_feedback",
      { settings, limiter: createRateLimitStore() },
    );
    expect(feedbackDecision).toEqual({ allowed: true });
  });

  it("summarises requests, tokens and top users for the admin panel", async () => {
    const overview = await getAiUsageOverview(7);

    expect(overview.totals.requests).toBeGreaterThanOrEqual(1);
    expect(overview.totals.totalTokens).toBeGreaterThanOrEqual(150);
    expect(overview.byFeature.some((row) => row.feature === "tutor")).toBe(true);
    expect(overview.topUsers.some((row) => row.userId === ids.target)).toBe(true);

    const expectedSince = addDays(localDayStart(new Date()), -6);
    expect(overview.since.getTime()).toBe(expectedSince.getTime());
  });
});
