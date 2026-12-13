"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  pickIdleAction,
  type PetIdleAction,
  type PetMood,
} from "@/domain/pet";

const IDLE_INTERVAL_MS = 4_600;

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/**
 * Drives the pet's ambient behavior: one idle motion every few seconds, chosen
 * deterministically from a mood-specific pool. It pauses when the tab is hidden
 * and stays static for users who ask the OS to reduce motion. `enabled` is the
 * explicit "live mode" switch on the pet room.
 */
export function usePetLive({
  mood,
  enabled = true,
}: {
  mood: PetMood;
  enabled?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const [action, setAction] = useState<PetIdleAction>(
    mood === "sleepy" ? "nap" : "breathe",
  );
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled || reduced) return;

    let cancelled = false;
    let counter = 0;
    let timer = 0;

    const schedule = (delay: number) => {
      timer = window.setTimeout(() => {
        if (cancelled) return;

        if (document.visibilityState === "visible") {
          counter += 1;
          setAction(pickIdleAction(`${mood}:${counter}:${Date.now()}`, mood));
          setTick((value) => value + 1);
        }

        schedule(IDLE_INTERVAL_MS + (counter % 3) * 700);
      }, delay);
    };

    schedule(2_400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, mood, reduced]);

  // Pausing live mode (or reduced motion) must show a calm pose immediately,
  // without waiting for the next timer tick.
  const visibleAction: PetIdleAction = !enabled
    ? "breathe"
    : reduced
      ? mood === "sleepy"
        ? "nap"
        : "breathe"
      : action;

  return { action: visibleAction, tick, reduced };
}
