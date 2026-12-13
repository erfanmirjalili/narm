"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { usePrefersReducedMotion } from "@/components/use-pet-live";
import {
  PixelHeart,
  PixelPet,
  type PixelPetPose,
} from "@/components/pixel-pet";
import {
  COMPANION_EVENT,
  quizReactionFor,
  type CompanionEventDetail,
  type CompanionReaction,
} from "@/components/pet-events";
import { PET_SPECIES_META, type PetSpecies } from "@/domain/pet";
import {
  sceneBucketFor,
  streakHearts,
  type SceneBucket,
} from "@/domain/pet-room";

const HIDDEN_KEY = "narm-corner-pet-hidden";
const HIDDEN_EVENT = "narm:corner-pet-hidden";
/** Every single reaction pose lasts about 1.5 seconds. */
const REACTION_MS = 1_500;
/** Gap between per-answer reactions after a quiz is submitted. */
const QUIZ_STEP_MS = 700;
/** Do not let a long quiz lock the pet in a loop. */
const MAX_QUIZ_STEPS = 6;
/** How long a speech bubble stays above the panel. */
const BUBBLE_MS = 8_000;

function subscribeNothing() {
  return () => {};
}

function subscribeHidden(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(HIDDEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(HIDDEN_EVENT, onChange);
  };
}

function readHidden(): boolean {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeHidden(hidden: boolean) {
  try {
    window.localStorage.setItem(HIDDEN_KEY, hidden ? "1" : "0");
  } catch {
    // Private mode: the toggle still works for this page via the event below.
  }
  window.dispatchEvent(new Event(HIDDEN_EVENT));
}

/**
 * Pixel-art companion panel at the bottom-left of learner pages.
 *
 * It is purely presentational: it reads the learner's chosen species, current
 * streak and time zone, and answers browser events with one short pose. It
 * never writes XP, streak, care or quest data and never calls the network.
 */
export function CornerPet({
  species,
  streak,
  scene,
  asleep,
  timeZone,
}: {
  species: PetSpecies;
  streak: number;
  scene: SceneBucket;
  asleep: boolean;
  timeZone: string;
}) {
  const pathname = usePathname();
  const reduced = usePrefersReducedMotion();
  const hidden = useSyncExternalStore(subscribeHidden, readHidden, () => false);
  // False on the server and during hydration, true once the client listeners
  // are attached. Tests (and assistive tooling) can wait for it instead of
  // racing the first event.
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const [reaction, setReaction] = useState<CompanionReaction | null>(null);
  const [seq, setSeq] = useState(0);
  const [bubble, setBubble] = useState<{ text: string; path: string } | null>(null);
  // The server picks the first scene. A slow timer lets an open tab cross into
  // evening or night and fade there, without a reload.
  const [shownScene, setShownScene] = useState<SceneBucket>(scene);
  const timers = useRef<number[]>([]);
  const bubbleTimer = useRef<number | null>(null);
  const pathnameRef = useRef(pathname);
  const reducedRef = useRef(reduced);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const hearts = streakHearts(streak);
  const onPetPage = pathname === "/pet" || (pathname ?? "").startsWith("/pet/");

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }, []);

  const clearBubbleTimer = useCallback(() => {
    if (bubbleTimer.current !== null) {
      window.clearTimeout(bubbleTimer.current);
      bubbleTimer.current = null;
    }
  }, []);

  const dismissBubble = useCallback(() => {
    clearBubbleTimer();
    setBubble(null);
  }, [clearBubbleTimer]);

  const showBubble = useCallback(
    (text: string) => {
      clearBubbleTimer();
      setBubble({ text, path: pathnameRef.current });
      bubbleTimer.current = window.setTimeout(() => {
        setBubble(null);
        bubbleTimer.current = null;
      }, BUBBLE_MS);
    },
    [clearBubbleTimer],
  );

  const playReaction = useCallback((next: CompanionReaction) => {
    setReaction(next);
    setSeq((value) => value + 1);
  }, []);

  useEffect(() => {
    function onReaction(event: Event) {
      const detail = (event as CustomEvent<CompanionEventDetail>).detail;
      if (!detail) return;

      if (detail.type === "reaction" && detail.reaction) {
        clearTimers();
        playReaction(detail.reaction);
        return;
      }

      if (detail.type === "quiz" && Array.isArray(detail.answers)) {
        clearTimers();
        const answers = detail.answers.slice(0, MAX_QUIZ_STEPS);
        const correct = answers.filter(Boolean).length;
        const final = quizReactionFor(correct, answers.length);
        const message = detail.message?.trim() || null;

        if (reducedRef.current || answers.length === 0) {
          playReaction(final);
          if (message) showBubble(message);
          return;
        }

        answers.forEach((isCorrect, index) => {
          timers.current.push(
            window.setTimeout(
              () => playReaction(isCorrect ? "happy" : "sad"),
              index * QUIZ_STEP_MS,
            ),
          );
        });
        timers.current.push(
          window.setTimeout(() => {
            playReaction(final);
            if (message) showBubble(message);
          }, answers.length * QUIZ_STEP_MS),
        );
      }
    }

    window.addEventListener(COMPANION_EVENT, onReaction);
    return () => {
      window.removeEventListener(COMPANION_EVENT, onReaction);
      clearTimers();
      clearBubbleTimer();
    };
  }, [clearBubbleTimer, clearTimers, playReaction, showBubble]);

  // A new reaction replaces the previous one and restarts its lifetime.
  useEffect(() => {
    if (!reaction) return;
    const timer = window.setTimeout(() => setReaction(null), REACTION_MS);
    return () => window.clearTimeout(timer);
  }, [reaction, seq]);

  useEffect(() => {
    const update = () => setShownScene(sceneBucketFor(timeZone, new Date()));
    const timer = window.setInterval(update, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [timeZone]);

  if (onPetPage) return null;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => writeHidden(false)}
        aria-label="نمایش پنل پت"
        title="نمایش پنل پت"
        data-testid="corner-pet-restore"
        className="corner-pet-anchor pointer-events-auto grid size-9 place-items-center rounded-full border border-line bg-surface text-base text-ink shadow-card transition hover:border-line-strong"
      >
        <span aria-hidden="true">🐾</span>
      </button>
    );
  }

  const pose: PixelPetPose = reduced
    ? asleep
      ? "sleeping"
      : "idle"
    : reaction
      ? "happy"
      : asleep
        ? "sleeping"
        : "idle";

  const motion = reduced
    ? "static"
    : reaction === "sad"
      ? "fail"
      : reaction
        ? "happy"
        : asleep
          ? "sleep"
          : "idle";
  const motionClass =
    motion === "idle"
      ? "pixel-pet-idle"
      : motion === "happy"
        ? "pixel-pet-happy"
        : motion === "fail"
          ? "pixel-pet-fail"
          : motion === "sleep"
            ? "pixel-pet-sleep"
            : "";

  return (
    <div
      data-testid="corner-pet"
      data-hydrated={hydrated ? "true" : "false"}
      data-pet={species}
      data-scene={shownScene}
      data-motion={motion}
      data-reaction={reaction ?? "idle"}
      data-asleep={asleep ? "true" : "false"}
      data-hearts={hearts.filled}
      data-reduced-motion={reduced ? "true" : "false"}
      className="corner-pet-anchor pointer-events-none w-[220px] max-[360px]:w-[190px] sm:w-[280px]"
    >
      <div className="relative">
        {bubble && bubble.path === pathname ? (
          <div
            data-testid="corner-pet-bubble"
            className="corner-pet-bubble pointer-events-auto absolute bottom-full start-0 mb-2 w-[min(15rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-surface px-3.5 py-3 pe-9 text-sm leading-6 text-ink-soft shadow-pop"
          >
            <p role="status" aria-live="polite">
              {bubble.text}
            </p>
            <button
              type="button"
              onClick={dismissBubble}
              aria-label="بستن پیام پت"
              className="absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <span aria-hidden="true">×</span>
            </button>
            <span
              aria-hidden="true"
              className="absolute -bottom-1 start-[calc(50%-6px)] size-3 rotate-45 border-b border-e border-line bg-surface"
            />
          </div>
        ) : null}
        <div
          data-testid="pixel-panel"
          data-scene={shownScene}
          data-asleep={asleep ? "true" : "false"}
          className="pixel-panel relative h-[86px] w-full overflow-hidden rounded-2xl border border-black/40 shadow-card sm:h-[110px]"
        >
          <PixelScene />

          <div
            data-testid="streak-hearts"
            data-filled={hearts.filled}
            data-total={hearts.total}
            title="هر قلب یک روز پیوسته است؛ تعداد دقیق در داشبورد است."
            aria-label={`${streak} روز پیاپی؛ تعداد دقیق در داشبورد دیده می‌شود.`}
            className="absolute right-2 top-2 z-10 flex gap-[3px]"
          >
            {Array.from({ length: hearts.total }, (_, index) => (
              <PixelHeart key={index} filled={index < hearts.filled} />
            ))}
          </div>

          <button
            type="button"
            onClick={() => playReaction("happy")}
            aria-label={`بازی با پت ${PET_SPECIES_META[species].label}`}
            title="یک واکنش کوتاه"
            className="pointer-events-auto absolute bottom-[4px] left-1/2 grid -translate-x-1/2 cursor-pointer place-items-center rounded-lg outline-none transition focus-visible:ring-2 focus-visible:ring-inverse-highlight sm:bottom-[5px]"
          >
            <span
              key={`${motion}-${seq}`}
              className={`relative block w-[48px] sm:w-[58px] ${motionClass}`}
              data-pose={pose}
            >
              <PixelPet
                species={species}
                pose={pose}
                className="h-auto w-full drop-shadow-[0_3px_0_rgba(0,0,0,0.35)]"
                label={`پت ${PET_SPECIES_META[species].label}${asleep ? "، خوابیده" : ""}`}
              />
              {pose === "sleeping" ? (
                <span
                  aria-hidden="true"
                  className="pixel-zzz absolute -top-2 right-0 text-[9px] font-bold text-inverse-text-soft"
                >
                  Z
                </span>
              ) : null}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              dismissBubble();
              writeHidden(true);
            }}
            aria-label="پنهان کردن پنل پت"
            title="پنهان کردن پنل پت"
            data-testid="corner-pet-hide"
            className="pointer-events-auto absolute left-1.5 top-1.5 z-20 grid size-5 place-items-center rounded-full bg-overlay text-[11px] leading-none text-inverse-text transition hover:bg-inverse-bg hover:text-inverse-text"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Layered pixel forest: sky, far trees, grass, stars and fireflies. */
function PixelScene() {
  return (
    <svg
      viewBox="0 0 280 110"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <rect width="280" height="110" fill="var(--px-sky)" />

      <g className="pixel-stars" fill="var(--px-star)">
        <rect x="18" y="10" width="2" height="2" className="pixel-star" />
        <rect x="48" y="6" width="2" height="2" />
        <rect x="90" y="16" width="2" height="2" className="pixel-star" />
        <rect x="132" y="8" width="2" height="2" />
        <rect x="176" y="14" width="2" height="2" className="pixel-star" />
        <rect x="210" y="6" width="2" height="2" />
      </g>

      <g className="pixel-sun" fill="var(--px-sun)">
        <rect x="94" y="16" width="10" height="10" />
        <rect x="97" y="12" width="4" height="2" />
        <rect x="97" y="28" width="4" height="2" />
        <rect x="90" y="19" width="2" height="4" />
        <rect x="106" y="19" width="2" height="4" />
      </g>

      <g className="pixel-rays" fill="var(--px-ray)">
        <rect x="112" y="0" width="7" height="78" />
        <rect x="150" y="10" width="4" height="66" />
        <rect x="198" y="0" width="5" height="74" />
      </g>

      <g fill="var(--px-far)">
        <rect x="8" y="0" width="12" height="90" />
        <rect x="0" y="4" width="28" height="8" />
        <rect x="2" y="0" width="22" height="6" />
        <rect x="44" y="0" width="10" height="90" />
        <rect x="34" y="10" width="30" height="8" />
        <rect x="38" y="4" width="22" height="7" />
        <rect x="112" y="0" width="14" height="92" />
        <rect x="100" y="8" width="38" height="8" />
        <rect x="106" y="2" width="26" height="7" />
        <rect x="196" y="0" width="10" height="90" />
        <rect x="186" y="12" width="30" height="8" />
        <rect x="190" y="4" width="22" height="8" />
        <rect x="250" y="0" width="16" height="92" />
        <rect x="238" y="8" width="38" height="9" />
        <rect x="246" y="2" width="24" height="7" />
      </g>

      <g fill="var(--px-mid)">
        <rect x="70" y="0" width="8" height="92" />
        <rect x="58" y="12" width="32" height="8" />
        <rect x="64" y="4" width="20" height="9" />
        <rect x="62" y="40" width="14" height="4" />
        <rect x="160" y="0" width="12" height="94" />
        <rect x="146" y="8" width="38" height="10" />
        <rect x="152" y="0" width="26" height="7" />
        <rect x="176" y="36" width="12" height="4" />
        <rect x="224" y="0" width="8" height="92" />
        <rect x="214" y="14" width="28" height="8" />
        <rect x="220" y="6" width="18" height="8" />
      </g>

      <rect y="86" width="280" height="24" fill="var(--px-ground)" />
      <rect y="86" width="280" height="4" fill="var(--px-grass-dark)" />

      <g fill="var(--px-grass-dark)">
        <path d="M8 92h24v-3h-5v-2H18v2H8Z" />
        <path d="M46 94h28v-4h-6v-3H56v3h-10Z" />
        <path d="M88 92h22v-3h-5v-2H96v2H88Z" />
        <path d="M150 93h30v-4h-7v-2h-14v2h-9Z" />
        <path d="M196 92h26v-3h-6v-2h-12v2h-8Z" />
        <path d="M240 94h30v-4h-7v-3h-14v3h-9Z" />
      </g>

      <g fill="var(--px-grass)">
        <rect x="12" y="93" width="2" height="5" />
        <rect x="18" y="91" width="2" height="7" />
        <rect x="24" y="94" width="2" height="4" />
        <rect x="52" y="94" width="2" height="5" />
        <rect x="58" y="92" width="2" height="7" />
        <rect x="64" y="95" width="2" height="4" />
        <rect x="94" y="93" width="2" height="5" />
        <rect x="100" y="91" width="2" height="7" />
        <rect x="106" y="94" width="2" height="4" />
        <rect x="156" y="94" width="2" height="5" />
        <rect x="162" y="92" width="2" height="7" />
        <rect x="168" y="95" width="2" height="4" />
        <rect x="202" y="93" width="2" height="5" />
        <rect x="208" y="91" width="2" height="7" />
        <rect x="246" y="94" width="2" height="5" />
        <rect x="252" y="92" width="2" height="7" />
        <rect x="258" y="95" width="2" height="4" />
      </g>

      <g className="pixel-fireflies" fill="var(--px-firefly)">
        <rect x="36" y="66" width="2" height="2" />
        <rect x="124" y="58" width="2" height="2" />
        <rect x="190" y="70" width="2" height="2" />
        <rect x="250" y="82" width="2" height="2" />
      </g>
    </svg>
  );
}
