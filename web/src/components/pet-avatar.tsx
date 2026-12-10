"use client";

import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

export type PetReaction = "idle" | "happy" | "feed" | "talk";

const REACTION_CLASS: Record<PetReaction, string> = {
  idle: "pet-idle",
  happy: "pet-react-happy",
  feed: "pet-react-feed",
  talk: "pet-react-talk",
};

const STAGE_SIZE: Record<PetStage, string> = {
  BABY: "text-5xl sm:text-6xl",
  SMALL: "text-6xl sm:text-7xl",
  TEEN: "text-7xl sm:text-8xl",
  ADULT: "text-8xl",
  MASTER: "text-8xl sm:text-9xl",
};

/**
 * Animated pet glyph. `seq` restarts the short reaction animation even when the
 * same action is repeated. All motion is CSS-only and disabled by the global
 * `prefers-reduced-motion` rule.
 */
export function PetAvatar({
  species,
  stage,
  reaction = "idle",
  seq = 0,
  size,
  className = "",
  showEffects = true,
}: {
  species: PetSpecies;
  stage: PetStage;
  reaction?: PetReaction;
  seq?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  showEffects?: boolean;
}) {
  const meta = PET_SPECIES_META[species];
  const stageLabel = PET_STAGE_META[stage].label;
  const sizeClass =
    size === "sm"
      ? "text-4xl"
      : size === "lg"
        ? "text-8xl sm:text-9xl"
        : STAGE_SIZE[stage];

  return (
    <div
      data-testid="pet-avatar"
      data-reaction={reaction}
      data-species={species}
      data-stage={stage}
      className={`relative grid place-items-center ${className}`}
    >
      <span
        aria-hidden="true"
        className="pet-halo absolute size-24 rounded-full bg-brand/25 blur-2xl sm:size-32"
      />
      <span
        key={`${reaction}-${seq}`}
        role="img"
        aria-label={meta.label}
        title={`${meta.label} · ${stageLabel}`}
        className={`relative z-10 select-none leading-none drop-shadow-sm ${sizeClass} ${REACTION_CLASS[reaction]}`}
      >
        {meta.glyph}
      </span>

      {showEffects && reaction === "happy" ? (
        <>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-1 text-xl"
            style={{ insetInlineStart: "18%", animationDelay: "0ms" }}
          >
            💗
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-3 text-sm"
            style={{ insetInlineStart: "62%", animationDelay: "120ms" }}
          >
            💖
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute top-2 text-base"
            style={{ insetInlineStart: "82%", animationDelay: "240ms" }}
          >
            💕
          </span>
        </>
      ) : null}

      {showEffects && reaction === "feed" ? (
        <>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-1 text-lg"
            style={{ insetInlineStart: "20%", animationDelay: "0ms" }}
          >
            🍎
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-3 text-sm"
            style={{ insetInlineStart: "68%", animationDelay: "140ms" }}
          >
            ✨
          </span>
        </>
      ) : null}

      {showEffects && reaction === "talk" ? (
        <>
          <span
            aria-hidden="true"
            className="pet-sparkle absolute -top-2 text-base"
            style={{ insetInlineStart: "14%" }}
          >
            ✨
          </span>
          <span
            aria-hidden="true"
            className="pet-sparkle absolute top-0 text-lg"
            style={{ insetInlineStart: "76%", animationDelay: "180ms" }}
          >
            💬
          </span>
        </>
      ) : null}
    </div>
  );
}
