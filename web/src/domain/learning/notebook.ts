import { z } from "zod";
import { formatFaNumber } from "@/domain/format";

/**
 * Error ledger and personal rules (Package B1).
 *
 * The ledger is derived from wrong `AttemptAnswer` rows; there is no second
 * source of truth. A learner can write one short personal rule per question so
 * the correction is expressed in their own words. None of this changes scoring,
 * XP or access.
 */

export const PERSONAL_RULE_MIN = 4;
export const PERSONAL_RULE_MAX = 240;

export function normalizeRuleText(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export const personalRuleSchema = z.object({
  text: z
    .string()
    .transform(normalizeRuleText)
    .pipe(
      z
        .string()
        .min(PERSONAL_RULE_MIN, "قانون شخصی باید حداقل ۴ حرف باشد.")
        .max(PERSONAL_RULE_MAX, "قانون شخصی نباید بیش از ۲۴۰ حرف باشد."),
    ),
});

export type PersonalRuleInput = z.infer<typeof personalRuleSchema>;

export type LedgerAnswerRow = {
  questionId: string;
  isCorrect: boolean;
  answeredAt: Date;
};

export type LedgerRuleRow = {
  questionId: string;
  text: string;
  updatedAt: Date;
};

export type LedgerStatus = "open" | "recovered";

export type ErrorLedgerEntry = {
  questionId: string;
  /** Open while the latest answer is still wrong. */
  status: LedgerStatus;
  attempts: number;
  wrongCount: number;
  lastWrongAt: Date;
  lastCorrectAt: Date | null;
  ruleText: string | null;
  ruleUpdatedAt: Date | null;
};

/**
 * Groups answer history by question and keeps questions that were answered
 * wrong at least once. The latest answer decides whether the entry is still
 * open or has been recovered by a later correct answer.
 */
export function buildErrorLedger(
  answers: readonly LedgerAnswerRow[],
  rules: readonly LedgerRuleRow[],
): ErrorLedgerEntry[] {
  const byQuestion = new Map<string, LedgerAnswerRow[]>();
  for (const answer of answers) {
    const list = byQuestion.get(answer.questionId) ?? [];
    list.push(answer);
    byQuestion.set(answer.questionId, list);
  }
  const ruleByQuestion = new Map(rules.map((rule) => [rule.questionId, rule]));

  const entries: ErrorLedgerEntry[] = [];
  for (const [questionId, rows] of byQuestion) {
    const ordered = [...rows].sort(
      (a, b) => a.answeredAt.getTime() - b.answeredAt.getTime(),
    );
    const wrong = ordered.filter((row) => !row.isCorrect);
    if (wrong.length === 0) continue;

    const lastWrong = wrong[wrong.length - 1]!;
    const correct = ordered.filter((row) => row.isCorrect);
    const lastCorrect = correct[correct.length - 1] ?? null;
    const latest = ordered[ordered.length - 1]!;
    const rule = ruleByQuestion.get(questionId) ?? null;

    entries.push({
      questionId,
      status: latest.isCorrect ? "recovered" : "open",
      attempts: ordered.length,
      wrongCount: wrong.length,
      lastWrongAt: lastWrong.answeredAt,
      lastCorrectAt: lastCorrect?.answeredAt ?? null,
      ruleText: rule?.text ?? null,
      ruleUpdatedAt: rule?.updatedAt ?? null,
    });
  }

  return entries.sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    const aTime =
      a.status === "open"
        ? a.lastWrongAt.getTime()
        : (a.lastCorrectAt ?? a.lastWrongAt).getTime();
    const bTime =
      b.status === "open"
        ? b.lastWrongAt.getTime()
        : (b.lastCorrectAt ?? b.lastWrongAt).getTime();
    return bTime - aTime;
  });
}

export type ErrorLedgerSummary = {
  total: number;
  open: number;
  recovered: number;
  withRule: number;
};

export function summarizeErrorLedger(
  entries: readonly ErrorLedgerEntry[],
): ErrorLedgerSummary {
  return {
    total: entries.length,
    open: entries.filter((entry) => entry.status === "open").length,
    recovered: entries.filter((entry) => entry.status === "recovered").length,
    withRule: entries.filter((entry) => entry.ruleText !== null).length,
  };
}

export function describeErrorLedger(summary: ErrorLedgerSummary): string {
  if (summary.total === 0) {
    return "هنوز اشتباهی ثبت نشده؛ بعد از اولین کوییز، اشتباه‌ها و قانون‌های شخصی‌ات اینجا جمع می‌شوند.";
  }
  return `${formatFaNumber(summary.open)} اشتباه باز · ${formatFaNumber(summary.recovered)} جبران‌شده · ${formatFaNumber(summary.withRule)} قانون شخصی`;
}
