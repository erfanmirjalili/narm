import type { ComponentType, ReactNode } from "react";

type IconType = ComponentType<{ className?: string }>;

/**
 * Shared page intro used by every signed-in surface. One calm, bright panel
 * with an eyebrow chip, a bold title and optional actions — the Dreams LMS
 * structure, dressed with the arcade accent tokens.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon: Icon,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: IconType;
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-brand/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -start-10 size-48 rounded-full bg-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-0 hidden w-1/2 dot-grid opacity-50 [mask-image:linear-gradient(to_left,black,transparent)] sm:block"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0 max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold tracking-widest text-brand-ink">
            {Icon ? (
              <Icon className="size-3.5" />
            ) : (
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
            )}
            {eyebrow}
          </p>
          <h1 className="mt-3 text-2xl font-black leading-tight text-ink sm:text-[2rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2.5 max-w-2xl text-sm leading-7 text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

/**
 * Small section heading with a gradient tick. Keeps the title as the heading
 * text only (meta / actions live beside it) so accessible names stay exact.
 */
export function SectionHeader({
  id,
  title,
  meta,
  action,
  icon: Icon,
}: {
  id?: string;
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  icon?: IconType;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="h-5 w-1.5 rounded-full bg-gradient-to-b from-brand to-accent"
        />
        {Icon ? <Icon className="size-4 text-brand" /> : null}
        <h2 id={id} className="text-lg font-black text-ink">
          {title}
        </h2>
      </div>
      {action ?? (meta ? <span className="text-xs font-medium text-muted">{meta}</span> : null)}
    </div>
  );
}
