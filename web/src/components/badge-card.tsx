import { AwardIcon } from "@/components/icons";

export type AchievementBadge = {
  code: string;
  title: string;
  description: string;
  order: number;
  earnedAt: Date | null;
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

/**
 * One badge on `/achievements`. Earned and locked badges share a layout so the
 * grid never jumps; state is carried by border, medal fill and the date line,
 * never by colour alone (the text says "هنوز کسب نشده" explicitly).
 */
export function BadgeCard({ badge }: { badge: AchievementBadge }) {
  const earned = badge.earnedAt !== null;

  return (
    <li
      data-testid={`badge-${badge.code}`}
      data-earned={earned ? "true" : "false"}
      className={`flex flex-col rounded-2xl border p-5 shadow-card ${
        earned ? "border-brand-soft bg-surface" : "border-dashed border-line-strong bg-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`grid size-11 place-items-center rounded-full ${
            earned ? "bg-brand-soft text-brand-ink" : "bg-surface-2 text-muted"
          }`}
          aria-hidden="true"
        >
          <AwardIcon className="size-5" />
        </span>
        {earned ? (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-ink">
            کسب شد
          </span>
        ) : (
          <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
            قفل
          </span>
        )}
      </div>

      <h3 className="mt-3 font-bold text-ink">{badge.title}</h3>
      <p className="mt-1 flex-1 text-sm leading-6 text-muted">{badge.description}</p>

      <p className="mt-3 text-[11px] leading-5 text-muted">
        {earned && badge.earnedAt
          ? `کسب شد — ${formatDate(badge.earnedAt)}`
          : "هنوز کسب نشده؛ شرایطش را بخوان و دنبالش کن."}
      </p>
    </li>
  );
}
