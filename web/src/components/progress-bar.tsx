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
  md: "h-2",
  lg: "h-2.5",
} as const;

const fills = {
  brand: "bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500",
  accent: "bg-gradient-to-r from-emerald-400 to-teal-500",
  inverse: "bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300",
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
        tone === "inverse" ? "bg-white/10" : "bg-surface-3"
      } ${trackSizes[size]} ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${percent}%`}
    >
      <div
        className={`relative h-full rounded-full transition-[width] duration-700 ease-out ${fills[tone]}`}
        style={{ width: `${percent}%` }}
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/25" />
      </div>
    </div>
  );
}
