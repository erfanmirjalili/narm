import { formatFaNumber } from "@/domain/format";
import {
  MASTERY_LABEL,
  type MasteryStatus,
  type MasterySummary,
} from "./mastery";

export type MasterySnapshot = {
  status: MasteryStatus;
  score: number;
  evidenceCount: number;
  delayedCorrect: number;
};

export type MasteryDirection = "up" | "down" | "same";

export type MasteryFeedback = {
  before: MasterySnapshot;
  after: MasterySnapshot;
  direction: MasteryDirection;
  title: string;
  body: string;
};

export function snapshotMastery(summary: MasterySummary): MasterySnapshot {
  return {
    status: summary.status,
    score: summary.score,
    evidenceCount: summary.evidenceCount,
    delayedCorrect: summary.delayedCorrect,
  };
}

/**
 * Short, advisory Persian copy shown after a quiz attempt. Mastery is derived
 * from evidence and never changes XP, unlocks or locks anything.
 */
export function buildMasteryFeedback(
  before: MasterySummary,
  after: MasterySummary,
): MasteryFeedback {
  const beforeSnapshot = snapshotMastery(before);
  const afterSnapshot = snapshotMastery(after);
  const direction: MasteryDirection =
    after.score > before.score
      ? "up"
      : after.score < before.score
        ? "down"
        : "same";
  const safeNote = "این عدد مشورتی است و روی XP یا دسترسی به درس‌ها اثری ندارد.";

  if (before.status !== "secure" && after.status === "secure") {
    return {
      before: beforeSnapshot,
      after: afterSnapshot,
      direction,
      title: "این درس حالا تثبیت‌شده است",
      body: `شاهد تأخیری درست ثبت شده و وضعیت از «${MASTERY_LABEL[before.status]}» به «${MASTERY_LABEL[after.status]}» رسید. ${safeNote}`,
    };
  }

  if (before.status === "secure" && after.status !== "secure") {
    return {
      before: beforeSnapshot,
      after: afterSnapshot,
      direction,
      title: "این درس از حالت تثبیت خارج شد",
      body: `وضعیت به «${MASTERY_LABEL[after.status]}» برگشت؛ امتیاز تسلط ${formatFaNumber(after.score)} است. ${safeNote}`,
    };
  }

  if (direction === "up") {
    return {
      before: beforeSnapshot,
      after: afterSnapshot,
      direction,
      title: "تسلط این درس کمی جلوتر رفت",
      body: `امتیاز تسلط از ${formatFaNumber(before.score)} به ${formatFaNumber(after.score)} رسید. ${safeNote}`,
    };
  }

  if (direction === "down") {
    return {
      before: beforeSnapshot,
      after: afterSnapshot,
      direction,
      title: "این تلاش امتیاز تسلط را کمی پایین آورد",
      body: `امتیاز تسلط از ${formatFaNumber(before.score)} به ${formatFaNumber(after.score)} رسید. با یک مرور کوتاه و پاسخ درست بعدی جبران می‌شود؛ درسی قفل نمی‌شود. ${safeNote}`,
    };
  }

  if (before.status !== after.status) {
    return {
      before: beforeSnapshot,
      after: afterSnapshot,
      direction,
      title: "وضعیت تسلط این درس عوض شد",
      body: `وضعیت از «${MASTERY_LABEL[before.status]}» به «${MASTERY_LABEL[after.status]}» رسید و امتیاز تسلط ${formatFaNumber(after.score)} است. ${safeNote}`,
    };
  }

  return {
    before: beforeSnapshot,
    after: afterSnapshot,
    direction,
    title: "شواهد این درس ثبت شد",
    body: `امتیاز تسلط روی ${formatFaNumber(after.score)} ماند و شواهد بیشتری برای قضاوت دقیق‌تر ثبت شد. ${safeNote}`,
  };
}
