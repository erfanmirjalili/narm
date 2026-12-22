import { formatFaNumber } from "@/domain/format";

/**
 * Portfolio evidence rubric (Package C3).
 *
 * A transparent, read-only rubric over persisted `LearningEvidence` rows. Each
 * lesson earns 0–2 points on four criteria (max 8). The rubric is advisory: it
 * never locks lessons, changes mastery, XP, streaks or scoring, and it does not
 * reward or penalize the learner.
 */

export const PORTFOLIO_MAX_POINTS = 8;

export const PORTFOLIO_CAVEAT =
  "این کارنامه فقط شواهد ثبت‌شده را روایت می‌کند؛ مشورتی است، درسی را قفل نمی‌کند و XP، نمره یا استریک نمی‌سازد.";

export const PORTFOLIO_CRITERIA = [
  "diagnose",
  "apply",
  "delayed",
  "spacing",
] as const;

export type PortfolioCriterionKey = (typeof PORTFOLIO_CRITERIA)[number];

export type PortfolioCriterionMeta = {
  label: string;
  description: string;
  levels: readonly [string, string, string];
};

export const PORTFOLIO_CRITERION_META: Record<
  PortfolioCriterionKey,
  PortfolioCriterionMeta
> = {
  diagnose: {
    label: "تشخیص",
    description: "دست‌کم یک شاهد در مرحلهٔ تشخیص (پروندهٔ اشتباه یا اشتباه روزانه).",
    levels: ["بدون شاهد تشخیص", "شروع تشخیص", "تشخیص درست"],
  },
  apply: {
    label: "کاربرد مستقل",
    description: "پاسخ درست در کوییز یا مرور، بدون کمک.",
    levels: ["بدون کاربرد", "کاربرد ثبت‌شده", "کاربرد مستقل درست"],
  },
  delayed: {
    label: "تأیید با فاصله",
    description: "پاسخ درست به همان سؤال پس از گذشت فاصله، بدون کمک.",
    levels: ["بدون تأیید", "تأیید ثبت‌شده", "تأیید درست با فاصله"],
  },
  spacing: {
    label: "توزیع در روزها",
    description: "شواهد این درس در چند روز مختلف ثبت شده‌اند.",
    levels: ["کمتر از ۲ روز", "۲ روز", "۳ روز یا بیشتر"],
  },
};

export type PortfolioEvidenceKind =
  | "DIAGNOSE"
  | "APPLY"
  | "DELAYED"
  | "CONFIDENCE";

export type PortfolioHelpLevel = "NONE" | "HINT" | "FULL";

export type PortfolioEvidenceRow = {
  lessonId: string;
  questionId?: string | null;
  kind: PortfolioEvidenceKind;
  source?: string;
  isCorrect: boolean;
  helpLevel: PortfolioHelpLevel;
  occurredAt: Date;
};

export type PortfolioCriterion = {
  key: PortfolioCriterionKey;
  label: string;
  description: string;
  level: 0 | 1 | 2;
  points: number;
  levelLabel: string;
  evidenceCount: number;
  correctCount: number;
};

export type PortfolioBand =
  | "empty"
  | "emerging"
  | "developing"
  | "complete";

export const PORTFOLIO_BAND_LABEL: Record<PortfolioBand, string> = {
  empty: "بدون شاهد",
  emerging: "شروع شواهد",
  developing: "شواهد در حال تکمیل",
  complete: "شواهد کامل",
};

export type LessonEvidenceRubric = {
  lessonId: string;
  points: number;
  maxPoints: number;
  band: PortfolioBand;
  bandLabel: string;
  criteria: PortfolioCriterion[];
  evidenceCount: number;
  lastEvidenceAt: Date | null;
};

export type PortfolioRubricSummary = {
  totalLessons: number;
  withEvidence: number;
  complete: number;
  developing: number;
  emerging: number;
  empty: number;
  averagePercent: number;
  evidenceCount: number;
  delayedReady: number;
};

type EvaluateOptions = {
  timeZone?: string;
};

function localDayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function bandFor(points: number): PortfolioBand {
  if (points <= 0) return "empty";
  if (points <= 3) return "emerging";
  if (points <= 6) return "developing";
  return "complete";
}

function levelForDiagnose(rows: readonly PortfolioEvidenceRow[]): 0 | 1 | 2 {
  const matching = rows.filter((row) => row.kind === "DIAGNOSE");
  if (matching.length === 0) return 0;
  return matching.some((row) => row.isCorrect) ? 2 : 1;
}

function levelForApply(rows: readonly PortfolioEvidenceRow[]): 0 | 1 | 2 {
  const matching = rows.filter((row) => row.kind === "APPLY");
  if (matching.length === 0) return 0;
  return matching.some((row) => row.isCorrect && row.helpLevel === "NONE")
    ? 2
    : 1;
}

function levelForDelayed(rows: readonly PortfolioEvidenceRow[]): 0 | 1 | 2 {
  const matching = rows.filter((row) => row.kind === "DELAYED");
  if (matching.length === 0) return 0;
  return matching.some((row) => row.isCorrect && row.helpLevel === "NONE")
    ? 2
    : 1;
}

function levelForSpacing(
  rows: readonly PortfolioEvidenceRow[],
  timeZone: string,
): 0 | 1 | 2 {
  if (rows.length === 0) return 0;
  const days = new Set(
    rows.map((row) => localDayKey(row.occurredAt, timeZone)),
  ).size;
  if (days >= 3) return 2;
  if (days === 2) return 1;
  return 0;
}

function criterion(
  key: PortfolioCriterionKey,
  level: 0 | 1 | 2,
  rows: readonly PortfolioEvidenceRow[],
): PortfolioCriterion {
  const meta = PORTFOLIO_CRITERION_META[key];
  const relevantKind =
    key === "diagnose"
      ? "DIAGNOSE"
      : key === "apply"
        ? "APPLY"
        : key === "delayed"
          ? "DELAYED"
          : null;
  const relevant =
    relevantKind === null
      ? rows
      : rows.filter((row) => row.kind === relevantKind);

  return {
    key,
    label: meta.label,
    description: meta.description,
    level,
    points: level,
    levelLabel: meta.levels[level],
    evidenceCount: relevant.length,
    correctCount: relevant.filter((row) => row.isCorrect).length,
  };
}

export function evaluateLessonRubric(
  lessonId: string,
  rows: readonly PortfolioEvidenceRow[],
  options: EvaluateOptions = {},
): LessonEvidenceRubric {
  const timeZone = options.timeZone ?? "Asia/Tehran";
  const criteria: PortfolioCriterion[] = [
    criterion("diagnose", levelForDiagnose(rows), rows),
    criterion("apply", levelForApply(rows), rows),
    criterion("delayed", levelForDelayed(rows), rows),
    criterion("spacing", levelForSpacing(rows, timeZone), rows),
  ];
  const points = criteria.reduce((sum, item) => sum + item.points, 0);
  const band = bandFor(points);
  const lastEvidenceAt = rows.reduce<Date | null>((latest, row) => {
    if (latest === null) return row.occurredAt;
    return row.occurredAt.getTime() > latest.getTime() ? row.occurredAt : latest;
  }, null);

  return {
    lessonId,
    points,
    maxPoints: PORTFOLIO_MAX_POINTS,
    band,
    bandLabel: PORTFOLIO_BAND_LABEL[band],
    criteria,
    evidenceCount: rows.length,
    lastEvidenceAt,
  };
}

export function evaluatePortfolio(
  lessons: readonly { lessonId: string }[],
  rows: readonly PortfolioEvidenceRow[],
  options: EvaluateOptions = {},
): {
  rubrics: LessonEvidenceRubric[];
  summary: PortfolioRubricSummary;
} {
  const byLesson = new Map<string, PortfolioEvidenceRow[]>();
  for (const row of rows) {
    const list = byLesson.get(row.lessonId) ?? [];
    list.push(row);
    byLesson.set(row.lessonId, list);
  }
  const rubrics = lessons.map((lesson) =>
    evaluateLessonRubric(lesson.lessonId, byLesson.get(lesson.lessonId) ?? [], options),
  );
  return { rubrics, summary: summarizePortfolio(rubrics) };
}

export function summarizePortfolio(
  rubrics: readonly LessonEvidenceRubric[],
): PortfolioRubricSummary {
  const totalLessons = rubrics.length;
  const pointsSum = rubrics.reduce((sum, rubric) => sum + rubric.points, 0);
  const maxSum = totalLessons * PORTFOLIO_MAX_POINTS;
  return {
    totalLessons,
    withEvidence: rubrics.filter((rubric) => rubric.evidenceCount > 0).length,
    complete: rubrics.filter((rubric) => rubric.band === "complete").length,
    developing: rubrics.filter((rubric) => rubric.band === "developing").length,
    emerging: rubrics.filter((rubric) => rubric.band === "emerging").length,
    empty: rubrics.filter((rubric) => rubric.band === "empty").length,
    averagePercent:
      maxSum > 0 ? Math.round((pointsSum / maxSum) * 100) : 0,
    evidenceCount: rubrics.reduce(
      (sum, rubric) => sum + rubric.evidenceCount,
      0,
    ),
    delayedReady: rubrics.filter((rubric) =>
      rubric.criteria.some(
        (item) => item.key === "delayed" && item.level === 2,
      ),
    ).length,
  };
}

export function describePortfolioRubric(rubric: LessonEvidenceRubric): string {
  return `${formatFaNumber(rubric.points)} از ${formatFaNumber(rubric.maxPoints)} امتیاز روبریک · ${rubric.bandLabel}`;
}
