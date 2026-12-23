"use client";

import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetIdleAction,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";
import {
  PetCharacter,
  type PetCharacterPose,
} from "@/components/pet-character";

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

/**
 * The illustration itself scales with the growth stage, so each stage is
 * visibly larger as well as more mature. `sm` is for compact pickers.
 */
const STAGE_BOX: Record<PetStage, string> = {
  BABY: "w-36 sm:w-44",
  SMALL: "w-40 sm:w-52",
  TEEN: "w-48 sm:w-60",
  ADULT: "w-56 sm:w-72",
  MASTER: "w-56 sm:w-72",
};

const LARGE_STAGE_BOX: Record<PetStage, string> = {
  BABY: "w-40 sm:w-48",
  SMALL: "w-44 sm:w-56",
  TEEN: "w-52 sm:w-64",
  ADULT: "w-60 sm:w-72",
  MASTER: "w-60 sm:w-72",
};

const CONFETTI_COLORS = [
  "var(--brand)",
  "var(--accent)",
  "var(--warn)",
  "var(--danger)",
  "var(--brand-strong)",
  "var(--accent-ink)",
];

function poseFor(
  reaction: PetReaction,
  ambient: PetIdleAction | "none",
  sleeping: boolean,
): PetCharacterPose {
  if (sleeping) return "sleeping";
  if (reaction === "happy" || reaction === "feed" || reaction === "play") {
    return "happy";
  }
  if (reaction === "talk") return "talk";
  if (reaction === "celebrate") return "celebrate";
  if (ambient === "nap") return "sleeping";
  return "idle";
}

/**
 * Anime companion illustration with CSS-only reactions. `seq` restarts the
 * short reaction animation even when the same action is repeated, while
 * `ambient` keeps the pet breathing/looking around when no explicit reaction
 * is playing. All motion is disabled by the global reduced-motion rule.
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
  sleeping = false,
}: {
  species: PetSpecies;
  stage: PetStage;
  reaction?: PetReaction;
  ambient?: PetIdleAction | "none";
  seq?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  showEffects?: boolean;
  sleeping?: boolean;
}) {
  const meta = PET_SPECIES_META[species];
  const stageLabel = PET_STAGE_META[stage].label;
  const boxClass =
    size === "sm"
      ? "w-16 sm:w-20"
      : size === "lg"
        ? LARGE_STAGE_BOX[stage]
        : STAGE_BOX[stage];
  const ambientClass =
    reaction === "idle" && ambient !== "none" ? AMBIENT_CLASS[ambient] : "";
  const pose = poseFor(reaction, ambient, sleeping);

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
          className="pet-halo pointer-events-none absolute size-24 rounded-full bg-brand/25 blur-2xl sm:size-32"
        />
      ) : null}
      <span className={`relative z-10 block ${boxClass} ${ambientClass}`}>
        <span
          key={`${reaction}-${seq}`}
          className={`block ${REACTION_CLASS[reaction]}`}
          title={`${meta.label} — ${stageLabel}`}
        >
          <PetCharacter
            species={species}
            stage={stage}
            pose={pose}
            label={meta.label}
            title={`${meta.label} — ${stageLabel}`}
            className="block h-auto w-full select-none drop-shadow-sm"
          />
        </span>
      </span>

      {showEffects && reaction === "happy" ? (
        <>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-1 text-xl"
            style={{ insetInlineStart: "18%", animationDelay: "0ms" }}
          >
            {"\uD83D\uDC97"}
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-3 text-sm"
            style={{ insetInlineStart: "62%", animationDelay: "120ms" }}
          >
            {"\uD83D\uDC96"}
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute top-2 text-base"
            style={{ insetInlineStart: "82%", animationDelay: "240ms" }}
          >
            {"\uD83D\uDC95"}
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
            {"\uD83C\uDF4E"}
          </span>
          <span
            aria-hidden="true"
            className="pet-heart absolute -top-3 text-sm"
            style={{ insetInlineStart: "68%", animationDelay: "140ms" }}
          >
            {"\u2728"}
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
            {"\u2728"}
          </span>
          <span
            aria-hidden="true"
            className="pet-sparkle absolute top-0 text-lg"
            style={{ insetInlineStart: "76%", animationDelay: "180ms" }}
          >
            {"\uD83D\uDCAC"}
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
            {"\uD83C\uDFBE"}
          </span>
          <span
            aria-hidden="true"
            className="pet-sparkle absolute -top-2 text-sm"
            style={{ insetInlineStart: "72%" }}
          >
            {"\u2728"}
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
          <span className="pet-sparkle absolute -top-4 end-1 text-lg">
            {"\u2728"}
          </span>
        </span>
      ) : null}

      {ambient === "nap" && reaction === "idle" ? (
        <span
          aria-hidden="true"
          className="pet-zzz absolute -top-1 end-2 text-sm"
        >
          {"\uD83D\uDCA4"}
        </span>
      ) : null}
    </div>
  );
}
