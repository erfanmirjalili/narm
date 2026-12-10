"use client";

import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetIdleAction,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

export type PetReaction =
  | "idle"
  | "happy"
  | "feed"
  | "talk"
  | "play"
  | "celebrate";

const REACTION_CLASS: Record<PetReaction, string> = {
  idle: "",
  happy: "pet-react-happy",
  feed: "pet-react-feed",
  talk: "pet-react-talk",
  play: "pet-react-play",
  celebrate: "pet-react-celebrate",
};

const AMBIENT_CLASS: Record<PetIdleAction, string> = {
  breathe: "pet-ambient-breathe",
  look: "pet-ambient-look",
  hop: "pet-ambient-hop",
  stretch: "pet-ambient-stretch",
  wiggle: "pet-ambient-wiggle",
  nap: "pet-ambient-nap",
};

const STAGE_SIZE: Record<PetStage, string> = {
  BABY: "text-5xl sm:text-6xl",
  SMALL: "text-6xl sm:text-7xl",
  TEEN: "text-7xl sm:text-8xl",
  ADULT: "text-8xl",
  MASTER: "text-8xl sm:text-9xl",
};

const CONFETTI_COLORS = [
  "var(--brand)",
  "var(--accent)",
  "var(--warn)",
  "var(--danger)",
  "var(--brand-strong)",
  "var(--accent-ink)",
];

/**
 * Animated pet glyph. `seq` restarts the short reaction animation even when the
 * same action is repeated, while `ambient` keeps the pet breathing/looking
 * around when no explicit reaction is playing. All motion is CSS-only and
 * disabled by the global `prefers-reduced-motion` rule.
 */
export function PetAvatar({
  species,
  stage,
  reaction = "idle",
  ambient = "breathe",
  seq = 0,
  size,
  className = "",
  showEffects = true,
}: {
  species: PetSpecies;
  stage: PetStage;
  reaction?: PetReaction;
  ambient?: PetIdleAction | "none";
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
  const ambientClass =
    reaction === "idle" && ambient !== "none" ? AMBIENT_CLASS[ambient] : "";

  return (
    <div
      data-testid="pet-avatar"
      data-reaction={reaction}
      data-ambient={ambient}
      data-species={species}
      data-stage={stage}
      className={`relative grid place-items-center ${className}`}
    >
      {showEffects ? (
        <span
          aria-hidden="true"
          className="pet-halo absolute size-24 rounded-full bg-brand/25 blur-2xl sm:size-32"
        />
      ) : null}
      <span
        className={`relative z-10 select-none leading-none drop-shadow-sm ${sizeClass} ${ambientClass}`}
      >
        <span
          key={`${reaction}-${seq}`}
          role="img"
          aria-label={meta.label}
          title={`${meta.label} · ${stageLabel}`}
          className={`block ${REACTION_CLASS[reaction]}`}
        >
          {meta.glyph}
        </span>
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

      {showEffects && reaction === "play" ? (
        <>
          <span
            aria-hidden="true"
            className="pet-ball absolute -bottom-2 text-lg"
            style={{ insetInlineStart: "16%" }}
          >
            🎾
          </span>
          <span
            aria-hidden="true"
            className="pet-sparkle absolute -top-2 text-sm"
            style={{ insetInlineStart: "72%" }}
          >
            ✨
          </span>
        </>
      ) : null}

      {showEffects && reaction === "celebrate" ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {CONFETTI_COLORS.map((color, index) => (
            <span
              key={color}
              className="pet-confetti absolute top-1 size-1.5 rounded-sm"
              style={{
                background: color,
                insetInlineStart: `${10 + index * 14}%`,
                animationDelay: `${index * 90}ms`,
              }}
            />
          ))}
          <span className="pet-sparkle absolute -top-4 end-1 text-lg">🎉</span>
        </span>
      ) : null}

      {ambient === "nap" && reaction === "idle" ? (
        <span
          aria-hidden="true"
          className="pet-zzz absolute -top-1 end-2 text-sm"
        >
          💤
        </span>
      ) : null}
    </div>
  );
}
