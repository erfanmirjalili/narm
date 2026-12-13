"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { PetAvatar, type PetReaction } from "@/components/pet-avatar";
import { usePetLive } from "@/components/use-pet-live";
import {
  PET_ACTIVITY_LABEL,
  PET_BOND_XP,
  PET_MOOD_META,
  PET_SPECIES,
  PET_SPECIES_META,
  PET_STAGE_META,
  PET_STAGES,
  type PetSpecies,
  type PetView,
} from "@/domain/pet";

type PetResponse = {
  view?: PetView;
  bubble?: { text: string; event: string } | null;
  error?: string;
};

type Action = "pet" | "feed" | "play" | "bubble" | "species";

const SPECIES_BLURB: Record<PetSpecies, string> = {
  DOG: "همراه وفادار؛ با هر درس دمش را تکان می‌دهد.",
  CAT: "آرام و کنجکاو؛ عاشق مرور کوتاه و منظم است.",
  CRAB: "کمی خجالتی؛ با کوئست‌ها و روزهای فعال بزرگ می‌شود.",
};

/**
 * The dedicated pet room: a large animated companion, the species gallery,
 * care actions and the bond-XP schedule. Species stays locked after SMALL, as
 * decided in ADR-029; the gallery explains that instead of hiding the choice.
 */
export function PetStudio({ initialView }: { initialView: PetView }) {
  const [view, setView] = useState(initialView);
  const [bubble, setBubble] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [reaction, setReaction] = useState<PetReaction>("idle");
  const [reactionSeq, setReactionSeq] = useState(0);
  const [live, setLive] = useState(true);

  const species = PET_SPECIES_META[view.species];
  const stage = PET_STAGE_META[view.stage];
  const mood = PET_MOOD_META[view.mood];
  const { action: ambient } = usePetLive({ mood: view.mood, enabled: live });
  const activityLabel = live
    ? PET_ACTIVITY_LABEL[ambient]
    : "حالت زنده خاموش است";

  useEffect(() => {
    // Deferred one tick so hydration always matches the server-rendered live
    // default; after that the stored preference wins.
    const timer = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem("narm:pet-live") === "off") {
          setLive(false);
        }
      } catch {
        // Storage can be blocked; the default live mode still works.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (reaction === "idle") return;
    const timer = window.setTimeout(() => setReaction("idle"), 1100);
    return () => window.clearTimeout(timer);
  }, [reaction, reactionSeq]);

  function triggerReaction(next: PetReaction) {
    setReaction(next);
    setReactionSeq((value) => value + 1);
  }

  function toggleLive() {
    setLive((value) => {
      const next = !value;
      try {
        window.localStorage.setItem("narm:pet-live", next ? "on" : "off");
      } catch {
        // Ignore storage failures; the switch still works for this session.
      }
      return next;
    });
  }

  async function send(action: Action, extra: Record<string, unknown> = {}) {
    setPending(action);
    setError(null);
    setNote(null);
    setBubble(null);

    try {
      const response = await fetch("/api/pet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = (await response.json()) as PetResponse;

      if (!response.ok) {
        setError(data.error ?? "درخواست انجام نشد. دوباره تلاش کن.");
        return;
      }

      if (data.view) setView(data.view);

      if (action === "bubble") {
        triggerReaction("talk");
        if (data.bubble) {
          setBubble(data.bubble.text);
        } else {
          setNote("پت الان حرف تازه‌ای ندارد؛ چند دقیقهٔ دیگر سراغش برو.");
        }
      } else if (action === "feed") {
        triggerReaction("feed");
      } else if (action === "play") {
        triggerReaction("play");
      } else {
        triggerReaction("happy");
      }
    } catch {
      setError("ارتباط برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-6" data-testid="pet-studio">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">
            همراه یادگیری
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">اتاق پت</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
            پت با درس‌ها و عادت‌های تو رشد می‌کند و حال‌وهوایش با زمان روز،
            استریک و فعالیتت عوض می‌شود. یک بار نوازش، غذا یا بازی او را فعال
            می‌کند؛ بعد از آن، اولین درس هر روز پاداش همراهی می‌دهد. این پاداش
            کوچک است و مثل بقیهٔ XPها به سقف روزانه احترام می‌گذارد.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="pet-live-toggle"
            aria-pressed={live}
            onClick={toggleLive}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
              live
                ? "border-brand bg-brand-soft text-brand-ink"
                : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${live ? "bg-brand" : "bg-muted"}`}
            />
            حالت زنده {live ? "روشن" : "خاموش"}
          </button>
          <Link
            href="/dashboard"
            className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
          >
            بازگشت به پیشرفت من
          </Link>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div
          className={`relative overflow-hidden rounded-3xl border border-line p-6 shadow-card ${
            view.mood === "sleepy"
              ? "bg-gradient-to-bl from-surface-3 via-surface to-surface"
              : "bg-gradient-to-bl from-brand-soft via-surface to-surface"
          }`}
        >
          <div className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/20 blur-3xl" />
          <span
            aria-hidden="true"
            className="absolute start-5 top-5 text-2xl"
            title={view.mood === "sleepy" ? "شب" : "روز"}
          >
            {view.mood === "sleepy" ? "🌙" : "☀️"}
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-8 start-[17%] end-[17%] h-4 rounded-full bg-surface-3"
          />
          <span
            aria-hidden="true"
            className={`absolute bottom-5 start-8 text-lg ${live ? "pet-ball" : ""}`}
          >
            🎾
          </span>
          <div className="relative flex flex-col items-center text-center">
            <PetAvatar
              species={view.species}
              stage={view.stage}
              reaction={reaction}
              ambient={live ? ambient : "none"}
              seq={reactionSeq}
              size="lg"
              className="min-h-40"
            />
            <p className="mt-2 text-lg font-bold text-ink">{species.label}</p>
            <p className="text-xs text-muted">مرحلهٔ {stage.label}</p>
            <p
              data-testid="pet-mood"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink"
            >
              <span aria-hidden="true">{mood.glyph}</span>
              {mood.label}
            </p>
            <p
              data-testid="pet-activity"
              aria-hidden="true"
              className="mt-1 text-xs text-muted"
            >
              {activityLabel}
            </p>

            <div
              aria-live="polite"
              className="mt-4 min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-7 text-ink-soft"
            >
              {bubble ? (
                <p data-testid="pet-speech">
                  <span aria-hidden="true" className="me-1">
                    {species.glyph}
                  </span>
                  {bubble}
                </p>
              ) : note ? (
                <p data-testid="pet-studio-note" className="text-xs text-muted">
                  {note}
                </p>
              ) : view.bubbleSuppressed ? (
                <p data-testid="pet-studio-note" className="text-xs text-muted">
                  {view.muted
                    ? "پت در تنظیمات بی‌صدا شده است؛ حباب‌ها نمایش داده نمی‌شوند."
                    : "ساعات آرام است؛ پت استراحت می‌کند و حبابی نشان نمی‌دهد."}
                </p>
              ) : (
                <p className="text-xs text-muted">
                  {view.active
                    ? "پت آمادهٔ وقت‌گذرانی با توست. نوازشش کن، غذا بده یا با توپ بازی کن."
                    : "یک بار نوازش، غذا یا بازی، پت را فعال می‌کند."}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void send("pet")}
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                نوازش (+۲)
              </button>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void send("feed")}
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                غذا بده (+۳)
              </button>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void send("play")}
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                بازی (+۲)
              </button>
              <button
                type="button"
                disabled={pending !== null || view.bubbleSuppressed}
                onClick={() => void send("bubble")}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
              >
                یک حرف بزن
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                امتیاز مراقبت:{" "}
                <span className="tabular-nums" data-testid="pet-care-score">
                  {view.careScore.toLocaleString("fa-IR")}
                </span>
              </p>
              <p className="text-xs text-muted">
                {view.nextStage
                  ? `${view.remaining.toLocaleString("fa-IR")} امتیاز تا ${PET_STAGE_META[view.nextStage].label}`
                  : "به بالاترین مرحله رسیده است"}
              </p>
            </div>
            <ProgressBar
              value={view.percent}
              label="پیشرفت پت تا مرحلهٔ بعد"
              size="sm"
              className="mt-2"
            />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-sm font-bold text-ink">پاداش همراهی</p>
            <p className="mt-1 text-xs leading-6 text-muted">
              فقط اولین درس کامل‌شده در هر روز، و فقط وقتی پت فعال باشد. اگر به
              سقف XP روزانه رسیده باشی، پرداختی انجام نمی‌شود.
            </p>
            <ul className="mt-3 space-y-1.5" data-testid="pet-bond-schedule">
              {PET_STAGES.map((item) => {
                const current = item === view.stage;
                return (
                  <li
                    key={item}
                    className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs ${
                      current
                        ? "bg-brand-soft font-semibold text-brand-ink"
                        : "text-ink-soft"
                    }`}
                  >
                    <span>{PET_STAGE_META[item].label}</span>
                    <span className="tabular-nums">
                      {PET_BOND_XP[item] > 0 ? (
                        <bdi dir="ltr">
                          +{PET_BOND_XP[item].toLocaleString("fa-IR")} XP
                        </bdi>
                      ) : (
                        "بدون پاداش"
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs leading-6 text-muted">
              {!view.active
                ? "پاداش هنوز فعال نیست؛ با اولین نوازش، غذا یا بازی فعال می‌شود."
                : view.bondXp > 0
                  ? (
                      <>
                        پت فعال است و امروز می‌تواند{" "}
                        <bdi dir="ltr">+{view.bondXp.toLocaleString("fa-IR")} XP</bdi>{" "}
                        به اولین درس اضافه کند.
                      </>
                    )
                  : "پت فعال است؛ با رشدش پاداش هم بیشتر می‌شود."}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pet-species-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pet-species-heading" className="text-lg font-bold text-ink">
            انتخاب گونه
          </h2>
          <span className="text-xs text-muted">
            {view.canChangeSpecies
              ? "تا مرحلهٔ کوچک می‌توانی گونه را عوض کنی."
              : "گونه پس از مرحلهٔ کوچک قفل می‌شود."}
          </span>
        </div>

        <ul className="grid gap-3 sm:grid-cols-3">
          {PET_SPECIES.map((key) => {
            const item = PET_SPECIES_META[key];
            const active = view.species === key;
            const locked = !view.canChangeSpecies;
            return (
              <li key={key}>
                <button
                  type="button"
                  data-testid={`pet-species-${key}`}
                  aria-pressed={active}
                  disabled={pending !== null || active || locked}
                  onClick={() => void send("species", { species: key })}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-start transition disabled:cursor-not-allowed ${
                    active
                      ? "border-brand bg-brand-soft"
                      : "border-line bg-surface hover:border-line-strong"
                  } ${locked && !active ? "opacity-60" : ""}`}
                >
                  <PetAvatar
                    species={key}
                    stage={view.stage}
                    size="sm"
                    ambient="none"
                    showEffects={false}
                    className="shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink">
                      {item.label}
                      {active ? " · انتخاب‌شده" : ""}
                    </span>
                    <span className="mt-0.5 block text-xs leading-6 text-muted">
                      {SPECIES_BLURB[key]}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!view.canChangeSpecies ? (
          <p className="text-xs leading-6 text-muted">
            پت به مرحلهٔ نوجوانی رسیده و گونه‌اش بخشی از هویت او شده است. مراقبت
            و انیمیشن‌ها همچنان در دسترس‌اند.
          </p>
        ) : null}
      </section>

      {view.muted ? (
        <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-xs leading-6 text-muted">
          پت بی‌صدا شده است. برای تغییر، از{" "}
          <Link href="/settings" className="font-semibold text-brand-ink">
            تنظیمات
          </Link>{" "}
          استفاده کن.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm leading-6 text-danger-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
