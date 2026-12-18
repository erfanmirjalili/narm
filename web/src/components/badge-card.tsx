import { AwardIcon, LockIcon } from "@/components/icons";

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
      className={`group relative flex flex-col overflow-hidden rounded-3xl border p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 ${
        earned
          ? "border-accent/35 bg-surface hover:border-accent/60"
          : "border-dashed border-line-strong bg-surface/80"
      }`}
    >
      {earned ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-10 -top-12 size-32 rounded-full bg-warn/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-warn via-accent to-brand"
          />
        </>
      ) : null}

      <div className="relative flex items-start justify-between gap-2">
        <span
          className={`relative grid size-14 place-items-center rounded-2xl transition ${
            earned
              ? "bg-gradient-to-br from-warn via-accent to-brand text-on-brand shadow-[0_10px_28px_-12px_color-mix(in_srgb,var(--warning)_75%,transparent)]"
              : "bg-surface-2 text-muted ring-1 ring-inset ring-line"
          }`}
          aria-hidden="true"
        >
          {earned ? <AwardIcon className="size-7" /> : <LockIcon className="size-6" />}
        </span>
        {earned ? (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-ink ring-1 ring-inset ring-accent/25">
            کسب شد
          </span>
        ) : (
          <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
            قفل
          </span>
        )}
      </div>

      <h3 className="relative mt-4 text-base font-black text-ink">{badge.title}</h3>
      <p className="relative mt-1 flex-1 text-sm leading-6 text-muted">{badge.description}</p>

      <p className="relative mt-4 border-t border-line/70 pt-3 text-[11px] leading-5 text-muted">
        {earned && badge.earnedAt
          ? `کسب شد — ${formatDate(badge.earnedAt)}`
          : "هنوز کسب نشده؛ شرایطش را بخوان و دنبالش کن."}
      </p>
    </li>
  );
}
