import type { ComponentType, ReactNode } from "react";
import { ArchitectureMotif } from "@/components/architecture-motif";

type IconType = ComponentType<{ className?: string }>;

/**
 * Shared page intro used by every signed-in surface. The architecture motif
 * echoes the product's system-design subject while staying quiet enough for
 * dense admin/teacher pages that reuse the same primitive.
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
    <header className="relative isolate overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
      <div
        aria-hidden="true"
        className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-24 -top-28 size-72 rounded-full bg-brand/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -start-14 size-56 rounded-full bg-accent/10 blur-3xl"
      />
      <ArchitectureMotif
        variant="network"
        className="pointer-events-none absolute -end-10 -top-6 hidden h-[125%] w-auto text-brand/15 sm:block"
      />
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-y-0 end-0 hidden w-1/2 opacity-30 [mask-image:linear-gradient(to_left,black,transparent)] sm:block"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0 max-w-2xl">
          <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft/85 px-3 py-1 text-[11px] font-bold text-brand-ink">
            {Icon ? (
              <Icon className="size-3.5" />
            ) : (
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
            )}
            {eyebrow}
          </p>
          <h1 className="mt-3 text-2xl font-bold leading-[1.45] text-ink sm:text-[2rem]">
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
 * Accessible inline help: a native <details> disclosure with an info icon so
 * dense rules stay out of the primary reading flow without relying on a
 * hover-only `title` tooltip.
 */
export function InfoHint({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <details className="group relative inline-block align-middle">
      <summary
        aria-label={label}
        className="grid size-5 cursor-pointer list-none place-items-center rounded-full border border-line bg-surface-2 text-[10px] font-bold text-muted transition hover:border-line-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden"
      >
        <span aria-hidden="true">i</span>
      </summary>
      <span
        role="note"
        className="absolute end-0 top-7 z-30 block w-64 rounded-2xl border border-line bg-surface p-3 text-xs font-normal leading-6 text-ink-soft shadow-pop"
      >
        {children}
      </span>
    </details>
  );
}

/**
 * Small section heading with a layered gradient tick. Keeps the title as the
 * heading text only (meta / actions live beside it) so accessible names stay
 * exact.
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
          className="relative grid h-5 w-5 shrink-0 place-items-center rounded-lg bg-brand-soft ring-1 ring-inset ring-brand/25"
        >
          {Icon ? (
            <Icon className="size-3 text-brand-ink" />
          ) : (
            <span className="size-1.5 rounded-full bg-gradient-to-br from-brand to-accent" />
          )}
        </span>
        <h2 id={id} className="text-lg font-bold text-ink">
          {title}
        </h2>
      </div>
      {action ?? (meta ? <span className="text-xs font-medium text-muted">{meta}</span> : null)}
    </div>
  );
}
