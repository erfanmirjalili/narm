import { formatFaNumber } from "@/domain/format";

export type WeeklyRecapSummary = {
  name: string | null;
  activeDays: number;
  answers: number;
  lessons: number;
  accuracy: number;
  xpEarned: number;
  streak: number;
  focusLesson: string | null;
};

/** Plain-text summary used for clipboard sharing (no personal id or link). */
export function buildWeeklyRecapText(recap: WeeklyRecapSummary): string {
  const who = recap.name ? `${recap.name} · ` : "";
  const lines = [
    `${who}هفتهٔ من در نارم`,
    `${formatFaNumber(recap.activeDays)} روز فعال از ۷ روز · ${formatFaNumber(recap.answers)} پاسخ · ${formatFaNumber(recap.lessons)} کوییز`,
    `دقت پاسخ‌ها: ${formatFaNumber(recap.accuracy)}٪ · ${formatFaNumber(recap.xpEarned)} XP`,
    `استریک فعلی: ${formatFaNumber(recap.streak)} روز`,
  ];
  if (recap.focusLesson) {
    lines.push(`تمرکز بعدی: ${recap.focusLesson}`);
  }
  return lines.join("\n");
}
