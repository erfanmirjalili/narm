import { formatFaNumber } from "@/domain/format";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { weekRangeFor, type WeekRange } from "./week";

/**
 * Async study pact (Package B3).
 *
 * Two accepted friends can agree on how many lessons each will finish this
 * week. The pact stores only the agreement; progress is derived from each
 * learner's completed attempts. It never changes XP, streaks or content access.
 */

export const STUDY_PACT_TARGET = {
  min: 1,
  max: 7,
  defaultTarget: 3,
} as const;

export function isValidPactTarget(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= STUDY_PACT_TARGET.min &&
    value <= STUDY_PACT_TARGET.max
  );
}

export function studyPactPair(
  actorId: string,
  otherId: string,
): { pairKey: string; requesterId: string; responderId: string } | null {
  if (!actorId || !otherId || actorId === otherId) return null;
  const [requesterId, responderId] =
    actorId < otherId ? [actorId, otherId] : [otherId, actorId];
  return { pairKey: `${requesterId}:${responderId}`, requesterId, responderId };
}

export function studyPactWeek(
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): WeekRange {
  return weekRangeFor(now, timeZone);
}

export type PactProgress = {
  completed: number;
  target: number;
  remaining: number;
  percent: number;
  reached: boolean;
};

export function pactProgress(
  completedLessons: number,
  targetLessons: number,
): PactProgress {
  const completed = Math.max(0, Math.trunc(completedLessons));
  const target = Math.max(1, Math.trunc(targetLessons));
  const reached = completed >= target;
  return {
    completed,
    target,
    remaining: Math.max(0, target - completed),
    percent: reached
      ? 100
      : Math.min(100, Math.round((completed / target) * 100)),
    reached,
  };
}

export function pactProgressLabel(progress: PactProgress): string {
  return progress.reached
    ? `${formatFaNumber(progress.completed)} درس کامل شد؛ به عهد رسید`
    : `${formatFaNumber(progress.completed)} از ${formatFaNumber(progress.target)} درس`;
}
