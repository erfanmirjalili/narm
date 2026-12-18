"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_THEME_PREFERENCE,
  isThemePreference,
  resolveTheme,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/domain/theme";
import { CheckIcon, PaletteIcon } from "@/components/icons";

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
    // Storage can be unavailable (private mode); fall back to the default.
  }

  const preference = isThemePreference(stored) ? stored : DEFAULT_THEME_PREFERENCE;
  const resolved = resolveTheme(
    preference,
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  return `${preference}|${resolved}`;
}

function getServerSnapshot(): string {
  return `${DEFAULT_THEME_PREFERENCE}|${DEFAULT_THEME_PREFERENCE}`;
}

function paintTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  // `dark` is kept on <html> for backwards compatibility with older tests and
  // any consumer that keys styling off it; the palette itself follows
  // `data-theme`.
  root.classList.toggle("dark", theme !== "light");
  root.style.colorScheme = theme === "light" ? "light" : "dark";
}

export function ThemeSwitcher({ className = "" }: { className?: string }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [snapshotPreference, snapshotTheme] = snapshot.split("|");
  const preference: ThemePreference = isThemePreference(snapshotPreference)
    ? snapshotPreference
    : DEFAULT_THEME_PREFERENCE;
  const resolved = snapshotTheme as ResolvedTheme;

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Mirror the resolved theme onto <html>. The pre-paint script already did
  // this for the first render; this keeps OS/system changes in sync.
  useEffect(() => {
    paintTheme(resolved);
  }, [resolved]);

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
      // Store "system" explicitly: removing the key would mean "never chose",
      // which falls back to the dark default on the next read.
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures; the DOM is still updated below.
    }

    paintTheme(
      resolveTheme(next, window.matchMedia("(prefers-color-scheme: dark)").matches),
    );
    notifyThemeChange();
    setOpen(false);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="انتخاب تم"
        aria-haspopup="true"
        aria-expanded={open}
        title="انتخاب تم"
        className={`flex size-9 items-center justify-center rounded-full border bg-surface transition ${
          open
            ? "border-brand/50 text-brand-ink ring-2 ring-brand/20"
            : "border-line text-ink-soft hover:border-line-strong hover:bg-surface-2 hover:text-ink"
        }`}
      >
        <PaletteIcon className="size-4" />
      </button>

      {open ? (
        <div
          role="group"
          aria-label="انتخاب تم"
          className="absolute end-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-3xl border border-line bg-surface p-2 shadow-pop"
        >
          <p className="px-3 pb-1.5 pt-2 text-[11px] font-bold tracking-widest text-muted">
            ظاهر نارم
          </p>
          {THEME_OPTIONS.map((option) => {
            const selected = preference === option.value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => choose(option.value)}
                aria-pressed={selected}
                className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2 text-sm transition ${
                  selected
                    ? "bg-brand-soft font-bold text-brand-ink"
                    : "text-ink-soft hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-6 shrink-0 rounded-full border shadow-sm ring-2 ${
                    selected ? "border-surface ring-brand/50" : "border-line-strong ring-transparent"
                  }`}
                  style={{ backgroundImage: option.swatch }}
                />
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
