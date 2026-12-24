"use client";

import { PetRig, type PetRigMood } from "@/components/pet-rig";
import { SparklesIcon } from "@/components/icons";
import { companionCelebrationFor } from "@/domain/companion";
import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

/** How long the quiz-result celebration stays on screen before auto-dismiss. */
export const PET_CELEBRATION_MS = 4200;

const CONFETTI_COLORS = [
  "var(--brand)",
  "var(--accent)",
  "var(--warn)",
  "var(--danger)",
  "var(--brand-strong)",
  "var(--accent-ink)",
];

const CONFETTI_POSITIONS = [
  { start: "12%", top: "30%", delay: "0ms" },
  { start: "84%", top: "26%", delay: "60ms" },
  { start: "20%", top: "16%", delay: "120ms" },
  { start: "76%", top: "15%", delay: "180ms" },
  { start: "8%", top: "52%", delay: "240ms" },
  { start: "88%", top: "48%", delay: "300ms" },
  { start: "24%", top: "72%", delay: "200ms" },
  { start: "72%", top: "74%", delay: "140ms" },
  { start: "36%", top: "10%", delay: "80ms" },
  { start: "62%", top: "12%", delay: "260ms" },
];

/**
 * Presentational quiz-completion celebration for an adopted companion. The
 * layer is pointer-events-none so it never blocks the result controls, and
 * its motion is CSS-only under prefers-reduced-motion. The parent owns the
 * auto-dismiss timer.
 */
export function PetCelebration({
  name,
  species,
  stage,
  score,
  maxScore,
}: {
  name: string;
  species: PetSpecies;
  stage: PetStage;
  score: number;
  maxScore: number;
}) {
  const copy = companionCelebrationFor({ name, score, maxScore });
  const speciesLabel = PET_SPECIES_META[species].label;
  const stageLabel = PET_STAGE_META[stage].label;
  const max = Math.max(0, maxScore);
  const percent = max > 0 ? (Math.max(0, score) / max) * 100 : 0;
  const mood: PetRigMood = copy.perfect
    ? "celebrate"
    : percent >= 60
      ? "happy"
      : "warm";

  return (
    <div
      data-testid="pet-celebration"
      data-species={species}
      data-stage={stage}
      data-perfect={copy.perfect ? "true" : "false"}
      data-mood={mood}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-4"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,color-mix(in_srgb,var(--primary)_22%,transparent),transparent_58%)]"
      />
      <div aria-hidden="true" className="absolute inset-0">
        {CONFETTI_POSITIONS.map((position, index) => (
          <span
            key={`${position.start}-${index}`}
            className="pet-confetti absolute size-2 rounded-sm shadow-sm"
            style={{
              insetInlineStart: position.start,
              top: position.top,
              background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
              animationDelay: position.delay,
            }}
          />
        ))}
      </div>

      <div className="pet-celebration-pop relative flex w-full max-w-[19rem] flex-col items-center rounded-[2rem] border border-brand/40 bg-surface/95 px-6 pb-5 pt-3 text-center shadow-pop backdrop-blur-md">
        <span
          aria-hidden="true"
          className="absolute -top-3 grid size-8 place-items-center rounded-full bg-gradient-to-br from-brand to-accent text-on-brand shadow-soft"
        >
          <SparklesIcon className="size-4" />
        </span>
        <span className="pet-celebration-bob relative block">
          <PetRig
            species={species}
            stage={stage}
            mood={mood}
            speaking
            label={name}
            title={`${name} — ${speciesLabel} — ${stageLabel}`}
            className="h-44 w-auto drop-shadow-[0_18px_22px_rgba(0,0,0,0.18)]"
          />
        </span>
        <p className="mt-1 max-w-full break-words text-lg font-extrabold leading-8 text-ink">
          {copy.title}
        </p>
        <p className="mt-1 max-w-full break-words text-sm font-medium leading-7 text-ink-soft">
          {copy.message}
        </p>
        <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
          <SparklesIcon className="size-3" />
          {speciesLabel} · {stageLabel}
        </p>
      </div>
    </div>
  );
}
