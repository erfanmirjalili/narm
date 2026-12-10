import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  AI_SETTING_ID,
  parseAiSettingsForm,
  type AiRuntimeSettings,
  type AiSettingsFormValues,
} from "@/domain/ai/quota";
import { getAiRuntimeSettings } from "@/server/ai/usage";

/**
 * Admin-facing AI usage and suspension services (S4-A / FR-30, FR-35).
 *
 * Everything here is read-only except suspend/restore, which writes the user
 * flag and one immutable `AuditLog` row in the same transaction.
 */

export const AI_USAGE_RANGES = [7, 30, 90] as const;
export type AiUsageRange = (typeof AI_USAGE_RANGES)[number];

export function parseAiUsageRange(value: string | undefined): AiUsageRange {
  const parsed = Number.parseInt(value ?? "", 10);
  return AI_USAGE_RANGES.includes(parsed as AiUsageRange)
    ? (parsed as AiUsageRange)
    : 30;
}

export type AiUsageActor = { id: string; role: Role };

export class AiAdminError extends Error {
  constructor(
    readonly code: "not_found" | "forbidden" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "AiAdminError";
  }
}

export type AiUsageOverview = Awaited<ReturnType<typeof getAiUsageOverview>>;

export async function getAiUsageOverview(
  days: AiUsageRange,
  now: Date = new Date(),
) {
  const since = addDays(localDayStart(now), -(days - 1));
  const where = { createdAt: { gte: since } };

  const [totals, statusGroups, featureGroups, userGroups, distinctUsers, recent] =
    await Promise.all([
      prisma.aiUsageLog.aggregate({
        where,
        _count: { _all: true },
        _sum: {
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
          costUsd: true,
        },
      }),
      prisma.aiUsageLog.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      prisma.aiUsageLog.groupBy({
        by: ["feature"],
        where,
        _count: { _all: true },
        _sum: { totalTokens: true, costUsd: true },
        orderBy: { _sum: { totalTokens: "desc" } },
      }),
      prisma.aiUsageLog.groupBy({
        by: ["userId"],
        where,
        _count: { _all: true },
        _sum: { totalTokens: true, costUsd: true },
        orderBy: { _sum: { totalTokens: "desc" } },
        take: 10,
      }),
      prisma.aiUsageLog.findMany({
        where,
        distinct: ["userId"],
        select: { userId: true },
      }),
      prisma.aiUsageLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 40,
        include: { user: { select: { email: true, name: true } } },
      }),
    ]);

  const topUserIds = userGroups.map((group) => group.userId);
  const topUsers =
    topUserIds.length === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: topUserIds } },
          select: {
            id: true,
            email: true,
            name: true,
            aiBlockedAt: true,
            aiBlockReason: true,
          },
        });
  const userById = new Map(topUsers.map((user) => [user.id, user]));

  const statusCounts = Object.fromEntries(
    statusGroups.map((group) => [group.status, group._count._all]),
  );

  return {
    since,
    totals: {
      requests: totals._count._all,
      promptTokens: totals._sum.promptTokens ?? 0,
      completionTokens: totals._sum.completionTokens ?? 0,
      totalTokens: totals._sum.totalTokens ?? 0,
      costUsd: Number(totals._sum.costUsd ?? 0),
      activeUsers: distinctUsers.length,
    },
    statusCounts,
    byFeature: featureGroups.map((group) => ({
      feature: group.feature,
      requests: group._count._all,
      totalTokens: group._sum.totalTokens ?? 0,
      costUsd: Number(group._sum.costUsd ?? 0),
    })),
    topUsers: userGroups.map((group) => ({
      userId: group.userId,
      requests: group._count._all,
      totalTokens: group._sum.totalTokens ?? 0,
      costUsd: Number(group._sum.costUsd ?? 0),
      email: userById.get(group.userId)?.email ?? "—",
      name: userById.get(group.userId)?.name ?? null,
      blockedAt: userById.get(group.userId)?.aiBlockedAt ?? null,
      blockReason: userById.get(group.userId)?.aiBlockReason ?? null,
    })),
    recent: recent.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      feature: row.feature,
      provider: row.provider,
      model: row.model,
      status: row.status,
      totalTokens: row.totalTokens,
      latencyMs: row.latencyMs,
      attempts: row.attempts,
      costUsd: Number(row.costUsd),
      userEmail: row.user.email,
      userName: row.user.name,
    })),
  };
}

function assertAdmin(actor: AiUsageActor): void {
  if (actor.role !== "ADMIN") {
    throw new AiAdminError("forbidden", "این عملیات فقط برای مدیر مجاز است.");
  }
}

function normalizeReason(raw: string | undefined): string {
  const reason = (raw ?? "").trim();
  if (reason.length < 3 || reason.length > 200) {
    throw new AiAdminError(
      "invalid",
      "دلیل محدودسازی باید بین ۳ تا ۲۰۰ کاراکتر باشد.",
    );
  }
  return reason;
}

/** Suspends metered AI for one user; login, lessons and quizzes keep working. */
export async function suspendAiUser(
  actor: AiUsageActor,
  input: { userId: string; reason?: string },
): Promise<void> {
  assertAdmin(actor);
  const reason = normalizeReason(input.reason);

  const target = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, role: true },
  });

  if (!target) throw new AiAdminError("not_found", "کاربر پیدا نشد.");
  if (target.role === "ADMIN") {
    throw new AiAdminError("invalid", "حساب مدیر را نمی‌توان محدود کرد.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: target.id },
      data: { aiBlockedAt: new Date(), aiBlockReason: reason },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "AI_USER_SUSPENDED",
        targetType: "User",
        targetId: target.id,
        meta: { reason },
      },
    }),
  ]);
}

/** Removes the AI suspension; idempotent and audited. */
export async function restoreAiUser(
  actor: AiUsageActor,
  userId: string,
): Promise<void> {
  assertAdmin(actor);

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!target) throw new AiAdminError("not_found", "کاربر پیدا نشد.");

  await prisma.$transaction([
    prisma.user.update({
      where: { id: target.id },
      data: { aiBlockedAt: null, aiBlockReason: null },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "AI_USER_RESTORED",
        targetType: "User",
        targetId: target.id,
        meta: {},
      },
    }),
  ]);
}

export type AiAdminSettingsView = {
  settings: AiRuntimeSettings;
  /** False until an admin saves the form for the first time. */
  persisted: boolean;
  updatedAt: Date | null;
  updatedByEmail: string | null;
};

/** Read-only view of the effective limits and kill switches for the admin page. */
export async function getAiAdminSettings(): Promise<AiAdminSettingsView> {
  const [settings, row] = await Promise.all([
    getAiRuntimeSettings(),
    prisma.aiSetting.findUnique({
      where: { id: AI_SETTING_ID },
      select: {
        updatedAt: true,
        updatedBy: { select: { email: true } },
      },
    }),
  ]);

  return {
    settings,
    persisted: Boolean(row),
    updatedAt: row?.updatedAt ?? null,
    updatedByEmail: row?.updatedBy?.email ?? null,
  };
}

/**
 * Saves the global AI limits and kill switches, then writes one immutable
 * audit row. Validation rejects out-of-range numbers instead of clamping, so a
 * typo cannot silently set an unintended budget.
 */
export async function updateAiSettings(
  actor: AiUsageActor,
  values: AiSettingsFormValues,
): Promise<AiRuntimeSettings> {
  assertAdmin(actor);

  const parsed = parseAiSettingsForm(values);
  if (!parsed.ok) {
    throw new AiAdminError("invalid", parsed.message);
  }

  const settings = parsed.settings;

  await prisma.$transaction([
    prisma.aiSetting.upsert({
      where: { id: AI_SETTING_ID },
      create: {
        id: AI_SETTING_ID,
        requestsPerMinute: settings.requestsPerMinute,
        dailyTokenBudget: settings.dailyTokenBudget,
        tutorEnabled: settings.enabled.tutor,
        feedbackEnabled: settings.enabled.short_answer_feedback,
        updatedById: actor.id,
      },
      update: {
        requestsPerMinute: settings.requestsPerMinute,
        dailyTokenBudget: settings.dailyTokenBudget,
        tutorEnabled: settings.enabled.tutor,
        feedbackEnabled: settings.enabled.short_answer_feedback,
        updatedById: actor.id,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "AI_SETTINGS_UPDATED",
        targetType: "AiSetting",
        targetId: AI_SETTING_ID,
        meta: settings,
      },
    }),
  ]);

  return settings;
}
