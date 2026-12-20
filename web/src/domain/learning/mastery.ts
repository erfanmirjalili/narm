/**
 * Pure, deterministic mastery derivation from learning evidence.
 *
 * Mastery is displayed only on the closed-cases page in the MVP. It never
 * changes XP, leaderboards, streaks, quests or content access, and it never
 * labels a lesson "secure" without at least one correct delayed verification.
 */

export type EvidenceKindValue = "DIAGNOSE" | "APPLY" | "DELAYED" | "CONFIDENCE";
export type EvidenceHelpLevel = "NONE" | "HINT" | "FULL";

export type MasteryEvidenceRow = {
  lessonId?: string;
  kind: EvidenceKindValue;
  isCorrect: boolean;
  helpLevel: EvidenceHelpLevel;
  occurredAt: Date;
};

export type MasteryStatus = "new" | "practicing" | "secure";

export type MasterySummary = {
  status: MasteryStatus;
  /** 0..100, saturated net weighted evidence. */
  score: number;
  evidenceCount: number;
  delayedCorrect: number;
  lastEvidenceAt: Date | null;
};

export const MASTERY_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const KIND_WEIGHT: Record<EvidenceKindValue, number> = {
  DIAGNOSE: 1,
  APPLY: 1,
  DELAYED: 2,
  CONFIDENCE: 1,
};

const HELP_MULTIPLIER: Record<EvidenceHelpLevel, number> = {
  NONE: 1,
  HINT: 0.5,
  FULL: 0,
};

function evidenceWeight(row: MasteryEvidenceRow): number {
  const multiplier = HELP_MULTIPLIER[row.helpLevel] ?? 0;
  if (multiplier <= 0) return 0;
  const base = KIND_WEIGHT[row.kind] * multiplier;
  // A wrong answer reduces the score gently, and still counts as evidence.
  return row.isCorrect ? base : -0.5 * multiplier;
}

/** Filters rows to the learner's in-window, not-future evidence. */
export function evidenceInWindow(
  rows: readonly MasteryEvidenceRow[],
  now: Date,
): MasteryEvidenceRow[] {
  const cutoff = now.getTime() - MASTERY_WINDOW_DAYS * DAY_MS;
  return rows
    .filter((row) => {
      const at = row.occurredAt.getTime();
      return at >= cutoff && at <= now.getTime();
    })
    .slice()
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}

/**
 * Computes mastery for one lesson (caller passes that lesson's evidence).
 * "secure" requires a correct DELAYED row with no later wrong row.
 */
export function masteryFor(
  rows: readonly MasteryEvidenceRow[],
  now: Date,
): MasterySummary {
  const inWindow = evidenceInWindow(rows, now);
  if (inWindow.length === 0) {
    return {
      status: "new",
      score: 0,
      evidenceCount: 0,
      delayedCorrect: 0,
      lastEvidenceAt: null,
    };
  }

  // Only prediction-relevant kinds count toward mastery. Confidence is
  // reserved and ignored while null/not present.
  const relevant = inWindow.filter((row) => row.kind !== "CONFIDENCE");
  let net = 0;
  let delayedCorrect = 0;
  let lastCorrectDelayedIndex = -1;
  let lastWrongIndex = -1;

  relevant.forEach((row, index) => {
    net += evidenceWeight(row);
    const independent =
      row.kind === "DELAYED" &&
      row.isCorrect &&
      (HELP_MULTIPLIER[row.helpLevel] ?? 0) > 0;
    if (independent) {
      delayedCorrect += 1;
      lastCorrectDelayedIndex = index;
    }
    if (!row.isCorrect) lastWrongIndex = index;
  });

  const score = Math.max(0, Math.min(100, Math.round(net * 12.5)));
  const secure = delayedCorrect > 0 && lastWrongIndex < lastCorrectDelayedIndex;

  return {
    status: secure ? "secure" : "practicing",
    score,
    evidenceCount: inWindow.length,
    delayedCorrect,
    lastEvidenceAt: inWindow[inWindow.length - 1]?.occurredAt ?? null,
  };
}

/** Convenience for pages that show mastery for more than one lesson. */
export function masteryByLesson(
  rows: readonly MasteryEvidenceRow[],
  now: Date,
): Map<string, MasterySummary> {
  const grouped = new Map<string, MasteryEvidenceRow[]>();
  for (const row of rows) {
    if (!row.lessonId) continue;
    const list = grouped.get(row.lessonId) ?? [];
    list.push(row);
    grouped.set(row.lessonId, list);
  }
  const result = new Map<string, MasterySummary>();
  for (const [lessonId, lessonRows] of grouped) {
    result.set(lessonId, masteryFor(lessonRows, now));
  }
  return result;
}

export const MASTERY_LABEL: Record<MasteryStatus, string> = {
  new: "شواهدی ثبت نشده",
  practicing: "در حال تمرین",
  secure: "تثبیت‌شده",
};
