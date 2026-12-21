type CoverVariant = "layers" | "flow" | "cache" | "queue";

const VARIANTS: CoverVariant[] = ["layers", "flow", "cache", "queue"];

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

/**
 * Deterministic cover family from the course slug/title. Teacher-authored
 * courses get the same shared visual language without needing a schema field;
 * known topic words still map to their natural metaphor.
 */
export function courseCoverVariant(slug: string, title: string): CoverVariant {
  const haystack = `${slug} ${title}`.toLowerCase();
  if (/(cach|redis|memory|حافظه)/.test(haystack)) return "cache";
  if (/(queue|messag|صف|پیام)/.test(haystack)) return "queue";
  if (/(scal|load|balanc|مقیاس|تعادل)/.test(haystack)) return "flow";
  if (/(basic|fundament|layer|مبانی|پایه)/.test(haystack)) return "layers";
  return VARIANTS[hashString(slug || title) % VARIANTS.length]!;
}

const COVER_TONES: Record<CoverVariant, { band: string; glow: string; badge: string }> = {
  layers: {
    band: "from-brand/35 via-brand-soft/60 to-surface-2",
    glow: "bg-brand/25",
    badge: "from-brand via-brand-strong to-brand-ink text-on-brand",
  },
  flow: {
    band: "from-accent/25 via-accent-soft/50 to-surface-2",
    glow: "bg-accent/20",
    badge: "from-accent via-accent to-brand text-on-accent",
  },
  cache: {
    band: "from-warn/25 via-warn-soft/40 to-surface-2",
    glow: "bg-warn/20",
    badge: "from-warn via-warn to-brand text-on-warning",
  },
  queue: {
    band: "from-brand/25 via-surface-3/50 to-surface-2",
    glow: "bg-brand/20",
    badge: "from-brand-ink via-brand to-brand-strong text-on-brand",
  },
};

/**
 * Shared course cover art. Pure CSS + inline SVG, theme-aware, decorative, and
 * responsive with no images or external assets.
 */
export function CourseCover({
  slug,
  title,
  lessonCount,
  indexLabel,
}: {
  slug: string;
  title: string;
  lessonCount: number;
  indexLabel: string;
}) {
  const variant = courseCoverVariant(slug, title);
  const tone = COVER_TONES[variant];

  return (
    <div
      aria-hidden="true"
      data-cover-variant={variant}
      className={`relative h-32 overflow-hidden bg-gradient-to-bl ${tone.band} sm:h-36`}
    >
      <div className="architecture-grid absolute inset-0 opacity-60" />
      <div className={`absolute -end-10 -top-12 size-40 rounded-full blur-2xl ${tone.glow}`} />
      <div className="absolute -bottom-10 -start-8 size-32 rounded-full bg-surface/40 blur-2xl" />
      <span className="absolute -bottom-5 start-4 text-[5.5rem] font-bold leading-none text-ink/5">
        {indexLabel}
      </span>

      <svg
        viewBox="0 0 260 132"
        fill="none"
        className="absolute inset-y-0 end-0 h-full w-[72%] max-w-[18rem] text-ink/65 sm:w-[60%]"
      >
        {variant === "layers" ? (
          <g transform="translate(128 20)">
            <path d="M0 10 98 46 0 82-98 46 0 10Z" fill="currentColor" opacity="0.12" />
            <path d="M-98 66 0 102l98-36M-98 86 0 122l98-36" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
            <path d="M0 10 98 46 0 82-98 46 0 10Z" stroke="currentColor" strokeWidth="1.5" opacity="0.7" />
            <rect x="-28" y="36" width="56" height="20" rx="7" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" opacity="0.85" />
            <circle cx="-98" cy="46" r="4" fill="currentColor" />
            <circle cx="98" cy="46" r="4" fill="currentColor" />
            <path d="M-48 46h20M28 46h20" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
          </g>
        ) : variant === "flow" ? (
          <g transform="translate(140 14)">
            <rect x="-110" y="16" width="46" height="34" rx="12" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
            <rect x="-12" y="48" width="46" height="66" rx="14" fill="currentColor" stroke="currentColor" strokeWidth="1.5" opacity="0.8" />
            <rect x="58" y="16" width="46" height="34" rx="12" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
            <path d="M-64 34h44c8 0 8 34 16 34M52 34H30c-8 0-8 34-16 34M-64 76h44c18 0 18 16 34 16M66 76H30c-18 0-18 16-34 16" stroke="currentColor" strokeWidth="1.2" opacity="0.55" strokeDasharray="4 5" />
            {[62, 76, 90].map((y) => (
              <circle key={y} cx="11" cy={y} r="3" fill="currentColor" />
            ))}
            <circle cx="-87" cy="33" r="4" fill="currentColor" />
            <circle cx="81" cy="33" r="4" fill="currentColor" />
          </g>
        ) : variant === "cache" ? (
          <g transform="translate(136 14)">
            <ellipse cx="24" cy="30" rx="60" ry="22" fill="currentColor" stroke="currentColor" strokeWidth="1.4" opacity="0.75" />
            <path d="M-36 30v36c0 12 27 22 60 22s60-10 60-22V30M-36 48v36c0 12 27 22 60 22s60-10 60-22V48" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
            <ellipse cx="24" cy="30" rx="26" ry="9" fill="var(--surface)" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
            <path d="M-80 92 24 30l104 62" stroke="currentColor" strokeWidth="1.1" opacity="0.4" strokeDasharray="3 6" />
            <circle cx="-80" cy="92" r="5" fill="currentColor" />
            <circle cx="128" cy="92" r="5" fill="currentColor" />
          </g>
        ) : (
          <g transform="translate(138 14)">
            <path d="M-100 48h54M30 48h54M-100 82h54M30 82h54" stroke="currentColor" strokeWidth="1.3" opacity="0.55" strokeDasharray="4 5" />
            <rect x="-46" y="28" width="92" height="66" rx="14" fill="currentColor" stroke="currentColor" strokeWidth="1.5" opacity="0.75" />
            {[42, 61, 80].map((x) => (
              <rect key={x} x={x - 46} y="42" width="16" height="18" rx="4" fill="currentColor" opacity="0.75" />
            ))}
            <circle cx="-100" cy="48" r="4" fill="currentColor" />
            <circle cx="-100" cy="82" r="4" fill="currentColor" />
            <circle cx="84" cy="48" r="4" fill="currentColor" />
            <circle cx="84" cy="82" r="4" fill="currentColor" />
            <path d="M0 94v18m0 0-8-8m8 8 8-8" stroke="currentColor" strokeWidth="1.4" opacity="0.65" />
          </g>
        )}
      </svg>

      <div className="relative flex h-full items-start justify-between gap-3 p-5">
        <span
          className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br shadow-[0_14px_30px_-16px_color-mix(in_srgb,var(--primary)_85%,transparent)] ring-1 ring-inset ring-white/15 transition motion-safe:group-hover:-rotate-3 group-hover:scale-105 ${tone.badge}`}
        >
          <CourseGlyph variant={variant} />
        </span>
        <span className="absolute bottom-4 end-5 hidden rounded-full border border-line bg-surface-glass px-2.5 py-1 text-[10px] font-bold text-ink-soft backdrop-blur sm:inline-flex">
          {lessonCount.toLocaleString("fa-IR")} ایستگاه
        </span>
      </div>
    </div>
  );
}

function CourseGlyph({ variant }: { variant: CoverVariant }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6" aria-hidden="true">
      {variant === "layers" ? (
        <>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
        </>
      ) : variant === "flow" ? (
        <>
          <rect x="3" y="5" width="6" height="5" rx="1.6" />
          <rect x="15" y="5" width="6" height="5" rx="1.6" />
          <rect x="9" y="14" width="6" height="6" rx="1.8" />
          <path d="M6 10v3h12v-3M12 10v4" />
        </>
      ) : variant === "cache" ? (
        <>
          <ellipse cx="12" cy="6" rx="8" ry="3" />
          <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
        </>
      ) : (
        <>
          <rect x="3" y="7" width="18" height="10" rx="3" />
          <path d="M8 12h8M6 10v4M18 10v4" />
        </>
      )}
    </svg>
  );
}
