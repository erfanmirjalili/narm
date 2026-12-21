/**
 * Signature architecture motif for Narm surfaces: a small system diagram
 * (nodes, queues, caches and balanced connections) drawn in currentColor so it
 * inherits each theme's semantic palette. Purely decorative.
 */
export function ArchitectureMotif({
  variant = "network",
  className,
}: {
  variant?: "network" | "stack" | "flow" | "dossier";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 420 320"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {variant === "stack" ? (
        <>
          <g stroke="currentColor" strokeWidth="1.2" opacity="0.35">
            <path d="M90 86 210 26l120 60-120 60L90 86Z" />
            <path d="M90 126 210 186l120-60M90 166 210 226l120-60" />
            <path d="M210 146v80" strokeDasharray="4 6" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.8">
            <rect x="164" y="58" width="92" height="44" rx="12" />
            <rect x="164" y="122" width="92" height="44" rx="12" />
            <rect x="164" y="186" width="92" height="44" rx="12" />
          </g>
          <g fill="currentColor">
            <circle cx="90" cy="86" r="5" />
            <circle cx="330" cy="86" r="5" />
            <circle cx="90" cy="126" r="5" />
            <circle cx="330" cy="126" r="5" />
            <circle cx="90" cy="166" r="5" />
            <circle cx="330" cy="166" r="5" />
            <circle cx="210" cy="80" r="4" opacity="0.7" />
            <circle cx="210" cy="144" r="4" opacity="0.7" />
            <circle cx="210" cy="208" r="4" opacity="0.7" />
          </g>
        </>
      ) : variant === "flow" ? (
        <>
          <g stroke="currentColor" strokeWidth="1.2" opacity="0.35">
            <rect x="34" y="30" width="352" height="260" rx="28" strokeDasharray="5 8" />
            <path d="M84 104h64m124 0h64M84 216h64m124 0h64" />
            <path d="M148 104c20 0 20 112 40 112M272 104c-20 0-20 112-40 112" strokeDasharray="4 6" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.8">
            <rect x="44" y="78" width="60" height="52" rx="14" />
            <rect x="184" y="82" width="52" height="140" rx="16" />
            <rect x="316" y="78" width="60" height="52" rx="14" />
          </g>
          <g fill="currentColor">
            <circle cx="74" cy="104" r="5" />
            <circle cx="346" cy="104" r="5" />
            <circle cx="196" cy="110" r="4" opacity="0.6" />
            <circle cx="224" cy="128" r="4" opacity="0.6" />
            <circle cx="196" cy="146" r="4" opacity="0.6" />
            <circle cx="224" cy="164" r="4" opacity="0.6" />
            <circle cx="196" cy="182" r="4" opacity="0.6" />
            <circle cx="224" cy="200" r="4" opacity="0.6" />
            <rect x="96" y="104" width="22" height="2" rx="1" />
            <rect x="258" y="104" width="38" height="2" rx="1" />
          </g>
        </>
      ) : variant === "dossier" ? (
        <>
          <g stroke="currentColor" strokeWidth="1.2" opacity="0.35">
            <path d="M80 58h230l38 38v166H80V58Z" />
            <path d="M80 118h268M80 170h268M80 222h268" strokeDasharray="4 7" />
            <path d="M310 58v38h38" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.8">
            <circle cx="134" cy="170" r="24" />
            <circle cx="212" cy="170" r="24" />
            <circle cx="290" cy="170" r="24" />
            <path d="M158 170h30m24 0h30" />
          </g>
          <g fill="currentColor">
            <circle cx="134" cy="170" r="5" />
            <circle cx="212" cy="170" r="5" />
            <circle cx="290" cy="170" r="5" />
            <rect x="106" y="82" width="90" height="8" rx="4" opacity="0.6" />
            <rect x="106" y="246" width="150" height="8" rx="4" opacity="0.4" />
          </g>
        </>
      ) : (
        <>
          <g stroke="currentColor" strokeWidth="1.2" opacity="0.32">
            <circle cx="210" cy="160" r="118" strokeDasharray="4 8" />
            <circle cx="210" cy="160" r="74" />
            <path d="M92 160h236M210 42v236" strokeDasharray="2 8" />
            <path d="M126 76 294 244M294 76 126 244" strokeDasharray="2 9" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.78">
            <rect x="174" y="124" width="72" height="72" rx="18" />
            <rect x="40" y="128" width="56" height="64" rx="16" />
            <rect x="324" y="128" width="56" height="64" rx="16" />
            <rect x="172" y="22" width="76" height="54" rx="16" />
            <rect x="172" y="244" width="76" height="54" rx="16" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.65">
            <path d="M96 160h78M246 160h78M210 76v48M210 196v48" />
            <path d="M138 106l42 24M282 106l-42 24M138 214l42-24M282 214l-42-24" />
          </g>
          <g fill="currentColor">
            <circle cx="68" cy="160" r="5" />
            <circle cx="352" cy="160" r="5" />
            <circle cx="210" cy="49" r="5" />
            <circle cx="210" cy="271" r="5" />
            <circle cx="210" cy="160" r="7" opacity="0.85" />
            <circle cx="144" cy="94" r="3.5" opacity="0.55" />
            <circle cx="276" cy="94" r="3.5" opacity="0.55" />
            <circle cx="144" cy="226" r="3.5" opacity="0.55" />
            <circle cx="276" cy="226" r="3.5" opacity="0.55" />
          </g>
        </>
      )}
    </svg>
  );
}

/**
 * Small four-point spark used as an accent on panels and around seals.
 */
export function SparkGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M12 1.5c.6 5.6 2.9 8 8.5 8.5-5.6.6-8 2.9-8.5 8.5-.5-5.6-2.9-8-8.5-8.5 5.6-.5 8-2.9 8.5-8.5Z" />
      <path d="M19 15.5c.3 2.4 1.2 3.3 3.5 3.5-2.3.3-3.2 1.2-3.5 3.5-.3-2.3-1.2-3.2-3.5-3.5 2.3-.2 3.2-1.1 3.5-3.5Z" opacity="0.6" />
    </svg>
  );
}
