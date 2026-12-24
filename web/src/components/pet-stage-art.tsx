"use client";

import Image, { type StaticImageData } from "next/image";
import {
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetIdleAction,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";
import type { PetReaction } from "@/components/pet-avatar";
import catBaby from "@/assets/pets/cat-baby.png";
import catSmall from "@/assets/pets/cat-small.png";
import catTeen from "@/assets/pets/cat-teen.png";
import catAdult from "@/assets/pets/cat-adult.png";
import dogBaby from "@/assets/pets/dog-baby.png";
import dogSmall from "@/assets/pets/dog-small.png";
import dogTeen from "@/assets/pets/dog-teen.png";
import dogAdult from "@/assets/pets/dog-adult.png";

/**
 * Stage mascot artwork for the /pet hero, adoption preview and growth strip.
 *
 * Each growth stage uses its own raster sprite (baby, small, teen, adult) so
 * the companion visibly grows taller and picks up new study gear. The wrapper
 * keeps the existing reaction/ambient animations, test hooks and accessibility
 * behavior used across the pet studio.
 */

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

// Fixed stage heights keep the sprites crisp regardless of their very
// different aspect ratios, while making the growth across stages obvious.
const STAGE_HEIGHT: Record<PetStage, string> = {
  BABY: "h-32 sm:h-40",
  SMALL: "h-40 sm:h-48",
  TEEN: "h-48 sm:h-60",
  ADULT: "h-56 sm:h-72",
  MASTER: "h-56 sm:h-72",
};

const MINI_HEIGHT = "h-10 sm:h-12";
const PICKER_HEIGHT = "h-16 sm:h-20";

type SpriteStage = Exclude<PetStage, "MASTER">;

const SPRITES: Record<PetSpecies, Record<SpriteStage, StaticImageData>> = {
  CAT: {
    BABY: catBaby,
    SMALL: catSmall,
    TEEN: catTeen,
    ADULT: catAdult,
  },
  DOG: {
    BABY: dogBaby,
    SMALL: dogSmall,
    TEEN: dogTeen,
    ADULT: dogAdult,
  },
};

export function PetStageArt({
  species,
  stage,
  reaction = "idle",
  ambient = "breathe",
  seq = 0,
  className = "",
  showEffects = true,
  sleeping = false,
  size = "stage",
  decorative = false,
}: {
  species: PetSpecies;
  stage: PetStage;
  reaction?: PetReaction;
  ambient?: PetIdleAction | "none";
  seq?: number;
  className?: string;
  showEffects?: boolean;
  sleeping?: boolean;
  size?: "stage" | "picker" | "mini";
  decorative?: boolean;
}) {
  const meta = PET_SPECIES_META[species];
  const stageLabel = PET_STAGE_META[stage].label;
  const ambientClass =
    reaction === "idle" && ambient !== "none" ? AMBIENT_CLASS[ambient] : "";
  const boxClass =
    size === "mini"
      ? MINI_HEIGHT
      : size === "picker"
        ? PICKER_HEIGHT
        : STAGE_HEIGHT[stage];
  const sprite = SPRITES[species][stage === "MASTER" ? "ADULT" : stage];
  const withEffects = showEffects && !decorative;
  return (
    <div
      data-testid={decorative ? undefined : "pet-avatar"}
      data-reaction={decorative ? undefined : reaction}
      data-ambient={decorative ? undefined : ambient}
      data-species={species}
      data-stage={stage}
      aria-hidden={decorative || undefined}
      className={`relative grid place-items-center ${className}`}
    >
      {withEffects ? (
        <span
          aria-hidden="true"
          className="pet-halo pointer-events-none absolute size-32 rounded-full bg-amber-200/35 blur-2xl sm:size-44"
        />
      ) : null}
      <span
        className={`relative z-10 block max-w-full ${boxClass} ${ambientClass}`}
      >
        <span
          key={`${reaction}-${seq}`}
          className={`block h-full ${decorative ? "" : REACTION_CLASS[reaction]}`}
          title={decorative ? undefined : `${meta.label} — ${stageLabel}`}
        >
          <Image
            src={sprite}
            alt={decorative ? "" : `${meta.label} — ${stageLabel}`}
            draggable={false}
            unoptimized
            data-pet-stage-art={species}
            data-art-stage={stage}
            className="mx-auto block h-full w-auto max-w-full select-none object-contain"
          />
        </span>
      </span>

      {withEffects && reaction === "happy" ? (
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

      {withEffects && reaction === "feed" ? (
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

      {withEffects && reaction === "talk" ? (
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

      {withEffects && reaction === "play" ? (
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

      {withEffects && reaction === "celebrate" ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {["var(--brand)", "var(--accent)", "var(--warn)", "var(--danger)", "var(--brand-strong)", "var(--accent-ink)"].map(
            (color, index) => (
              <span
                key={color}
                className="pet-confetti absolute top-1 size-1.5 rounded-sm"
                style={{
                  background: color,
                  insetInlineStart: `${10 + index * 14}%`,
                  animationDelay: `${index * 90}ms`,
                }}
              />
            ),
          )}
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

      {sleeping ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 end-0 text-xl opacity-80"
        >
          {"\uD83D\uDCA4"}
        </span>
      ) : null}
    </div>
  );
}
