import { formatFaNumber } from "@/domain/format";
import {
  evaluateBadgeCriteria,
  parseBadgeCriteria,
  type BadgeCriteriaType,
  type BadgeStats,
} from "./badges";

/**
 * Read-only badge audit (Package C1).
 *
 * Badges are data-driven. This module checks that each definition is valid,
 * derives each learner's current progress for unearned badges, and gives admins
 * a catalog-level audit of definitions and awards. It never writes or revokes
 * a badge and never changes XP, streaks or access.
 */

export const BADGE_AUDIT_CAVEAT =
  "این ممیزی فقط خواندنی است و هیچ نشانی اعطا یا حذف نمی‌کند؛ شاخص‌ها از وضعیت فعلی حساب‌ها ساخته می‌شوند.";

export const BADGE_CRITERIA_LABEL: Record<BadgeCriteriaType, string> = {
  lessons_completed: "درس کامل‌شده",
  perfect_quizzes: "کوییز بی‌خطا",
  current_streak: "روز پیوسته",
  level: "سطح",
  friends: "دوست پذیرفته‌شده",
  total_answers: "پاسخ ثبت‌شده",
};

export type BadgeAuditDefinition = {
  code: string;
  title: string;
  description?: string;
  criteria: unknown;
  threshold: number;
  active?: boolean;
  order?: number;
};

export type LearnerBadgeAudit = {
  code: string;
  valid: boolean;
  criteriaType: BadgeCriteriaType | null;
  criteriaLabel: string | null;
  current: number | null;
  target: number | null;
  percent: number;
  eligibleNow: boolean;
  earned: boolean;
  issues: string[];
  /** Short Persian progress copy for an unearned, valid badge. */
  progressLabel: string | null;
};

function validateThreshold(threshold: number): boolean {
  return Number.isFinite(threshold) && threshold > 0;
}

function inspectDefinition(definition: BadgeAuditDefinition): {
  valid: boolean;
  criteriaType: BadgeCriteriaType | null;
  current: number | null;
  target: number | null;
  percent: number;
  eligibleNow: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const criteria = parseBadgeCriteria(definition.criteria);
  const thresholdValid = validateThreshold(definition.threshold);

  if (!criteria) {
    issues.push("شرط این نشان در داده‌ها نامعتبر است و هرگز اعطا نمی‌شود.");
  }
  if (!thresholdValid) {
    issues.push("آستانهٔ این نشان باید عددی مثبت باشد.");
  }

  if (!criteria || !thresholdValid) {
    return {
      valid: false,
      criteriaType: criteria?.type ?? null,
      current: null,
      target: thresholdValid ? Math.trunc(definition.threshold) : null,
      percent: 0,
      eligibleNow: false,
      issues,
    };
  }

  const current = 0;
  return {
    valid: true,
    criteriaType: criteria.type,
    current,
    target: Math.trunc(definition.threshold),
    percent: 0,
    eligibleNow: false,
    issues,
  };
}

export function auditLearnerBadges(
  definitions: readonly BadgeAuditDefinition[],
  stats: BadgeStats,
  earnedCodes: ReadonlySet<string>,
): LearnerBadgeAudit[] {
  return definitions.map((definition) => {
    const base = inspectDefinition(definition);
    if (!base.valid || !base.criteriaType || base.target === null) {
      return {
        code: definition.code,
        valid: false,
        criteriaType: base.criteriaType,
        criteriaLabel: base.criteriaType
          ? BADGE_CRITERIA_LABEL[base.criteriaType]
          : null,
        current: null,
        target: base.target,
        percent: 0,
        eligibleNow: false,
        earned: earnedCodes.has(definition.code),
        issues: base.issues,
        progressLabel: null,
      };
    }

    const current = Math.max(0, Math.trunc(badgeCurrentValue(base.criteriaType, stats)));
    const percent = Math.max(
      0,
      Math.min(100, Math.round((current / base.target) * 100)),
    );
    const criteria = parseBadgeCriteria(definition.criteria);
    const eligibleNow =
      criteria !== null &&
      evaluateBadgeCriteria(criteria, definition.threshold, stats);
    const earned = earnedCodes.has(definition.code);
    const shown = Math.min(current, base.target);

    return {
      code: definition.code,
      valid: true,
      criteriaType: base.criteriaType,
      criteriaLabel: BADGE_CRITERIA_LABEL[base.criteriaType],
      current,
      target: base.target,
      percent,
      eligibleNow,
      earned,
      issues: [],
      progressLabel: earned
        ? null
        : `${formatFaNumber(shown)} از ${formatFaNumber(base.target)} ${BADGE_CRITERIA_LABEL[base.criteriaType]}`,
    };
  });
}

function badgeCurrentValue(type: BadgeCriteriaType, stats: BadgeStats): number {
  switch (type) {
    case "lessons_completed":
      return stats.lessonsCompleted;
    case "perfect_quizzes":
      return stats.perfectQuizzes;
    case "current_streak":
      return stats.currentStreak;
    case "level":
      return stats.level;
    case "friends":
      return stats.friends;
    case "total_answers":
      return stats.totalAnswers;
  }
}

export type LearnerBadgeAuditSummary = {
  total: number;
  earned: number;
  eligiblePending: number;
  invalid: number;
};

export function summarizeLearnerBadgeAudit(
  rows: readonly LearnerBadgeAudit[],
): LearnerBadgeAuditSummary {
  return {
    total: rows.length,
    earned: rows.filter((row) => row.earned).length,
    eligiblePending: rows.filter((row) => !row.earned && row.eligibleNow).length,
    invalid: rows.filter((row) => !row.valid).length,
  };
}

export type BadgeCatalogUser = {
  userId: string;
  stats: BadgeStats;
  earnedCodes: ReadonlySet<string>;
};

export type CatalogBadgeAudit = {
  code: string;
  title: string;
  description: string;
  active: boolean;
  order: number;
  valid: boolean;
  criteriaType: BadgeCriteriaType | null;
  criteriaLabel: string | null;
  target: number | null;
  issues: string[];
  earnedCount: number;
  eligibleNowCount: number;
  missingAwardCount: number;
};

export type BadgeCatalogAuditSummary = {
  total: number;
  active: number;
  invalid: number;
  eligibleNow: number;
  missingAwards: number;
  learners: number;
};

export function auditBadgeCatalog(
  definitions: readonly BadgeAuditDefinition[],
  users: readonly BadgeCatalogUser[],
): {
  rows: CatalogBadgeAudit[];
  summary: BadgeCatalogAuditSummary;
} {
  const rows: CatalogBadgeAudit[] = definitions.map((definition) => {
    const base = inspectDefinition(definition);
    const criteria = parseBadgeCriteria(definition.criteria);
    const thresholdValid = validateThreshold(definition.threshold);
    const active = definition.active ?? true;
    const earnedCount = users.filter((user) =>
      user.earnedCodes.has(definition.code),
    ).length;

    let eligibleNowCount = 0;
    let missingAwardCount = 0;
    if (base.valid && criteria && thresholdValid) {
      for (const user of users) {
        if (!evaluateBadgeCriteria(criteria, definition.threshold, user.stats)) {
          continue;
        }
        eligibleNowCount += 1;
        if (active && !user.earnedCodes.has(definition.code)) {
          missingAwardCount += 1;
        }
      }
    }

    return {
      code: definition.code,
      title: definition.title,
      description: definition.description ?? "",
      active,
      order: definition.order ?? 0,
      valid: base.valid,
      criteriaType: base.criteriaType,
      criteriaLabel: base.criteriaType
        ? BADGE_CRITERIA_LABEL[base.criteriaType]
        : null,
      target: thresholdValid ? Math.trunc(definition.threshold) : null,
      issues: base.issues,
      earnedCount,
      eligibleNowCount,
      missingAwardCount,
    };
  });

  const summary: BadgeCatalogAuditSummary = {
    total: rows.length,
    active: rows.filter((row) => row.active).length,
    invalid: rows.filter((row) => !row.valid).length,
    eligibleNow: rows.reduce((sum, row) => sum + row.eligibleNowCount, 0),
    missingAwards: rows.reduce((sum, row) => sum + row.missingAwardCount, 0),
    learners: users.length,
  };

  return {
    rows: rows.sort((a, b) => a.order - b.order || a.code.localeCompare(b.code)),
    summary,
  };
}
