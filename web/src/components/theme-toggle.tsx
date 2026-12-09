"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  isThemePreference,
  resolveTheme,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/domain/theme";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";

const listeners = new Set<() => void>();

function notifyThemeChange() {
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => onChange();
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) onChange();
  };

  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Snapshot encodes both the preference and the currently resolved theme, so
 * React re-renders when the OS switches while the user is in "system" mode.
 */
function getSnapshot(): string {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); fall back to system.
  }

  const preference = isThemePreference(stored) ? stored : "system";
  const dark =
    resolveTheme(
      preference,
      window.matchMedia("(prefers-color-scheme: dark)").matches,
    ) === "dark";

  return `${preference}|${dark ? "dark" : "light"}`;
}

function getServerSnapshot(): string {
  return "system|light";
}

function paintTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

const optionIcons = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
} as const;

export function ThemeToggle({ className = "" }: { className?: string }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [snapshotPreference, snapshotTheme] = snapshot.split("|");
  const preference: ThemePreference = isThemePreference(snapshotPreference)
    ? snapshotPreference
    : "system";
  const isDark = snapshotTheme === "dark";

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Mirror the resolved theme onto <html>. The pre-paint script already did
  // this for the first render; this keeps OS/system changes in sync.
  useEffect(() => {
    paintTheme(isDark);
  }, [isDark]);

  // Close the popover on outside click or Escape.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function choose(next: ThemePreference) {
    try {
      if (next === "system") {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage failures; the DOM is still updated below.
    }

    paintTheme(
      resolveTheme(
        next,
        window.matchMedia("(prefers-color-scheme: dark)").matches,
      ) === "dark",
    );
    notifyThemeChange();
    setOpen(false);
  }

  const ToggleIcon = isDark ? MoonIcon : SunIcon;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="انتخاب تم"
        aria-haspopup="true"
        aria-expanded={open}
        title="انتخاب تم"
        className="flex size-9 items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
      >
        <ToggleIcon className="size-4" />
      </button>

      {open ? (
        <div
          role="group"
          aria-label="انتخاب تم"
          className="absolute end-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-pop"
        >
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold text-muted">تم نمایش</p>
          {THEME_OPTIONS.map((option) => {
            const Icon = optionIcons[option.value];
            const selected = preference === option.value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => choose(option.value)}
                aria-pressed={selected}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                  selected
                    ? "bg-brand-soft font-semibold text-brand-ink"
                    : "text-ink-soft hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <Icon className="size-4" />
                <span className="flex-1 text-start">{option.label}</span>
                {selected ? <CheckIcon className="size-4" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
