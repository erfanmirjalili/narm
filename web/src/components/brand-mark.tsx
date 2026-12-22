/**
 * The Narm mark: three pixel steps climbing toward a spark.
 *
 * Pure `currentColor` so the surrounding surface decides the contrast. The
 * header puts it on the brand gradient (`text-on-brand`), which keeps the mark
 * readable in every theme without a second asset.
 */
export function BrandMark({
  className,
  width,
  height,
}: {
  className?: string;
  /** Explicit dimensions for non-CSS renderers such as `next/og`. */
  width?: number;
  height?: number;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      width={width}
      height={height}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="20" width="6.5" height="5.5" rx="1.4" opacity="0.55" />
      <rect x="12.75" y="14.5" width="6.5" height="11" rx="1.4" opacity="0.78" />
      <rect x="22" y="9.5" width="6.5" height="16" rx="1.4" />
      <path d="M25.25 1.2 26.4 4.35 29.55 5.5 26.4 6.65 25.25 9.8 24.1 6.65 20.95 5.5 24.1 4.35Z" />
    </svg>
  );
}
