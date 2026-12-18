type ProgressBarProps = {
  /** Progress from 0 to 100. Values outside the range are clamped. */
  value: number;
  label: string;
  size?: "sm" | "md" | "lg";
  tone?: "brand" | "accent" | "inverse";
  className?: string;
};

const trackSizes = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-3",
} as const;

const fills = {
  brand: "bg-gradient-to-l from-brand via-brand-strong to-accent",
  accent: "bg-gradient-to-l from-accent via-accent to-accent-ink",
  inverse: "bg-gradient-to-l from-inverse-brand-strong via-inverse-brand to-inverse-success",
} as const;

export function ProgressBar({
  value,
  label,
  size = "md",
  tone = "brand",
  className = "",
}: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div
      className={`w-full overflow-hidden rounded-full ${
        tone === "inverse"
          ? "bg-inverse-surface-strong"
          : "bg-surface-3 shadow-[inset_0_1px_2px_rgb(2_6_23/0.18)]"
      } ${trackSizes[size]} ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${percent}%`}
    >
      <div
        className={`relative h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out ${fills[tone]}`}
        style={{ width: `${percent}%` }}
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-full bg-inverse-highlight" />
      </div>
    </div>
  );
}
