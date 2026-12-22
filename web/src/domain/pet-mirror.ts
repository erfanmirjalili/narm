import { formatFaNumber } from "@/domain/format";
import type { CalibrationTone } from "./learning/calibration";

/**
 * Pet learning mirror (Package B6).
 *
 * Translates persisted learning facts into a short, kind reflection voiced by
 * the pet. It is read-only and purely presentational: it never changes care,
 * bond XP, scoring, streaks or access, and it never labels a learner.
 */

export const PET_MIRROR_CAVEAT =
  "پت فقط فعالیت‌های ثبت‌شده را آینه می‌کند؛ قضاوت نمی‌کند، XP جداگانه نمی‌دهد و درسی را قفل نمی‌کند.";

export type PetMirrorFacts = {
  lessonsCompleted: number;
  /** Seven-day activity facts, same window as the dashboard rhythm card. */
  activeDays: number;
  answers: number;
  correctAnswers: number;
  currentStreak: number;
  weakLesson: { title: string; accuracy: number; answers: number } | null;
  secureLessonTitle: string | null;
  calibrationTone: CalibrationTone | "none";
  personalRules: number;
};

export type PetMirrorTone = "new" | "steady" | "proud" | "curious";

export type PetLearningMirror = {
  tone: PetMirrorTone;
  headline: string;
  message: string;
  facts: { label: string; value: string }[];
};

export function buildPetLearningMirror(facts: PetMirrorFacts): PetLearningMirror {
  const lessons = Math.max(0, Math.trunc(facts.lessonsCompleted));
  const activeDays = Math.max(0, Math.trunc(facts.activeDays));
  const answers = Math.max(0, Math.trunc(facts.answers));
  const correct = Math.min(answers, Math.max(0, Math.trunc(facts.correctAnswers)));
  const streak = Math.max(0, Math.trunc(facts.currentStreak));
  const rules = Math.max(0, Math.trunc(facts.personalRules));
  const accuracy = answers > 0 ? Math.round((correct / answers) * 100) : null;

  const table: { label: string; value: string }[] = [
    { label: "درس کامل‌شده", value: formatFaNumber(lessons) },
    {
      label: "دقت ۷ روز اخیر",
      value: accuracy === null ? "—" : `${formatFaNumber(accuracy)}٪`,
    },
    { label: "روزهای فعال ۷ روز اخیر", value: formatFaNumber(activeDays) },
    { label: "قانون شخصی", value: formatFaNumber(rules) },
  ];

  if (lessons === 0 && answers === 0) {
    return {
      tone: "new",
      headline: "هنوز چیزی برای آینه کردن نیست",
      message:
        "با اولین درس یا کوییز، پت الگوی یادگیری‌ات را اینجا نشان می‌دهد. فعلاً فقط منتظر توست.",
      facts: table,
    };
  }

  if (facts.weakLesson && answers >= 3 && accuracy !== null && accuracy < 75) {
    const weak = facts.weakLesson;
    return {
      tone: "curious",
      headline: `پت حواسش به «${weak.title}» هست`,
      message: `در ${formatFaNumber(weak.answers)} پاسخ اخیر این درس ${formatFaNumber(weak.accuracy)}٪ درست بودی. یک مرور کوتاه یا نوشتن یک قانون شخصی می‌تواند کمک کند؛ هیچ درسی قفل نمی‌شود و مجبور نیستی الان برگردی.`,
      facts: table,
    };
  }

  if (streak >= 3 || facts.secureLessonTitle) {
    return {
      tone: "proud",
      headline: facts.secureLessonTitle
        ? `پت به تثبیت «${facts.secureLessonTitle}» افتخار می‌کند`
        : `${formatFaNumber(streak)} روز پیوسته؛ پت سرحال است`,
      message: facts.secureLessonTitle
        ? "شواهد تأخیری نشان می‌دهند این درس برایت جا افتاده است. این تثبیت مشورتی است و از شواهد ساخته می‌شود، نه از XP یا استریک."
        : "پیوستگی‌ات را دوست دارد؛ یادت باشد استریک با کارت مرخصی هم نگه داشته می‌شود و هیچ درسی به آن وابسته نیست.",
      facts: table,
    };
  }

  const calibrationNote =
    facts.calibrationTone === "overconfident"
      ? " اطمینانت کمی از نتیجه جلوتر بود؛ قبل از انتخاب یک دلیل مخالف پیدا کن."
      : facts.calibrationTone === "underconfident"
        ? " بیشتر از آنچه فکر می‌کردی درست بودی؛ به شواهدت اعتماد کن."
        : "";

  return {
    tone: "steady",
    headline: `پت ${accuracy === null ? "شروع مسیر" : `${formatFaNumber(accuracy)}٪ از پاسخ‌های اخیرت`} را آینه می‌کند`,
    message: `${formatFaNumber(activeDays)} روز فعال در هفتهٔ گذشته داشتی.${
      accuracy === null
        ? ""
        : ` دقت پاسخ‌های ۷ روز اخیر ${formatFaNumber(accuracy)}٪ بود.`
    }${calibrationNote}`,
    facts: table,
  };
}
