"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ProgressBar } from "@/components/progress-bar";
import type { PetReaction } from "@/components/pet-avatar";
import { PetCharacter } from "@/components/pet-character";
import { PetRoom } from "@/components/pet-room";
import { PetStageArt } from "@/components/pet-stage-art";
import { XpAmount } from "@/components/xp-amount";
import { usePetLive } from "@/components/use-pet-live";
import {
  BoltIcon,
  CheckIcon,
  PawIcon,
  SparklesIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import {
  COMPANION_MEMORY_META,
  COMPANION_STAGES,
  COMPANION_STAGE_META,
  type CompanionAccessoryKey,
  type CompanionView,
} from "@/domain/companion";
import {
  PET_BOND_XP,
  PET_MOOD_META,
  PET_SPECIES,
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
} from "@/domain/pet";
import {
  PET_MIRROR_CAVEAT,
  type PetLearningMirror,
} from "@/domain/pet-mirror";

type PetResponse = {
  view?: CompanionView;
  bubble?: { text: string; event: string } | null;
  error?: string;
};

type Action = "adopt" | "bubble" | "accessory";

const SPECIES_BLURB: Record<PetSpecies, string> = {
  DOG: "همراه وفادار؛ با هر درس دمش را تکان می‌دهد و خاطره‌ها را نگه می‌دارد.",
  CAT: "آرام و کنجکاو؛ عاشق مرور کوتاه و منظم است و کنار پنجره چرت می‌زند.",
};

const UNLOCK_STAGE_LABEL: Record<
  (typeof COMPANION_STAGES)[number],
  string
> = {
  BABY: COMPANION_STAGE_META.BABY.label,
  SMALL: COMPANION_STAGE_META.SMALL.label,
  TEEN: COMPANION_STAGE_META.TEEN.label,
  ADULT: COMPANION_STAGE_META.ADULT.label,
};

const PRIMARY_BUTTON =
  "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-[0_14px_30px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:-translate-y-0.5 hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

/**
 * The four-stage growth path as a tiny visual timeline under the hero. It makes
 * the baby-to-adult progression visible even before the companion has grown.
 */
function PetGrowthJourney({
  species,
  stage,
}: {
  species: PetSpecies;
  stage: (typeof COMPANION_STAGES)[number];
}) {
  const currentIndex = COMPANION_STAGES.indexOf(stage);
  return (
    <div
      data-testid="pet-growth-journey"
      role="group"
      aria-label="مسیر رشد همراه"
      className="relative z-[1] mt-1 w-full max-w-sm rounded-3xl border border-line bg-surface/80 px-2.5 py-2 text-center shadow-soft backdrop-blur"
    >
      <div className="flex items-end justify-between gap-0.5">
        {COMPANION_STAGES.map((item, index) => {
          const current = item === stage;
          const future = index > currentIndex;
          return (
            <div
              key={item}
              className="flex min-w-0 flex-1 items-center gap-0.5"
            >
              <div
                className={`flex min-w-0 flex-1 flex-col items-center rounded-2xl px-0.5 pb-1 pt-1.5 transition ${
                  current
                    ? "bg-brand-soft ring-1 ring-inset ring-brand/35"
                    : ""
                }`}
              >
                <PetStageArt
                  species={species}
                  stage={item}
                  size="mini"
                  decorative
                  ambient="none"
                  showEffects={false}
                  className={future ? "opacity-50 saturate-[0.55]" : ""}
                />
                <span
                  className={`mt-0.5 max-w-full truncate text-[10px] font-bold ${
                    current
                      ? "text-brand-ink"
                      : future
                        ? "text-muted/85"
                        : "text-ink-soft"
                  }`}
                >
                  {COMPANION_STAGE_META[item].label}
                </span>
              </div>
              {index < COMPANION_STAGES.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`shrink-0 pb-5 text-xs ${
                    index < currentIndex ? "text-brand" : "text-muted/60"
                  }`}
                >
                  ←
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The companion room and shared scrapbook. Before adoption it offers the
 * one-time name + species choice; afterwards it shows the named companion,
 * growth from real learning, a study-driven personality, one small daily wish,
 * the memory timeline, optional milestone keepsakes and the read-only learning
 * mirror. There are no care/feed/play chores and nothing here writes XP.
 */
export function PetStudio({
  initialView,
  petMistake = null,
  mirror = null,
}: {
  initialView: CompanionView;
  petMistake?: ReactNode;
  mirror?: PetLearningMirror | null;
}) {
  const [view, setView] = useState(initialView);
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<PetSpecies>(initialView.species);
  const [bubble, setBubble] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [reaction, setReaction] = useState<PetReaction>("idle");
  const [reactionSeq, setReactionSeq] = useState(0);
  const [live, setLive] = useState(true);

  const speciesMeta = PET_SPECIES_META[view.species];
  const stageMeta = PET_STAGE_META[view.stage];
  const moodMeta = PET_MOOD_META[view.mood];
  const { action: ambient } = usePetLive({
    mood: view.mood,
    enabled: live && view.adopted,
  });
  const equipped = view.accessories.find((item) => item.equipped) ?? null;
  const greeting =
    view.absence.daysAway > 0
      ? view.absence.greeting
      : view.absence.resting
        ? "یه چرت کوتاه زدم؛ حالا بیدارم!"
        : null;
  const hasSpeechArea = Boolean(
    bubble || note || view.bubbleSuppressed || greeting,
  );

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

  async function send(
    action: Action,
    extra: Record<string, unknown> = {},
  ) {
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
          setNote(
            view.bubbleSuppressed
              ? "الان زمان حرف زدن نیست؛ چند دقیقهٔ دیگر سراغش برو."
              : "همراهت الان حرف تازه‌ای ندارد؛ چند دقیقهٔ دیگر سراغش برو.",
          );
        }
      } else {
        triggerReaction("happy");
      }
    } catch {
      setError("ارتباط برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.");
    } finally {
      setPending(null);
    }
  }

  function equip(key: CompanionAccessoryKey | null) {
    void send("accessory", { key });
  }

  return (
    <div className="space-y-6" data-testid="pet-studio">
      <PageHeader
        eyebrow="همراه یادگیری"
        icon={PawIcon}
        title="اتاق پت"
        description={
          view.adopted
            ? "این اتاق، دفترچهٔ خاطره‌های شماست. همراهت با درس‌ها، کوئست‌ها و مرورهای واقعی رشد می‌کند و از عادت‌های مطالعه‌ات شخصیت می‌گیرد؛ نه با کلیک‌های تکراری. هیچ چیز اینجا به XP یا دسترسی وابسته نیست."
            : "یک همراه انتخاب کن که با یادگیری واقعی تو رشد کند و خاطره‌هایتان را نگه دارد. نام و گونه را یک بار انتخاب می‌کنی و بعد با هم بزرگ می‌شوید؛ بدون غذادادن یا کارهای روزانهٔ اجباری."
        }
        actions={
          <>
            {view.adopted ? (
              <button
                type="button"
                data-testid="pet-live-toggle"
                aria-pressed={live}
                onClick={toggleLive}
                className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold shadow-sm transition ${
                  live
                    ? "border-brand/45 bg-brand-soft text-brand-ink"
                    : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`relative flex size-2.5 ${live ? "" : "opacity-70"}`}
                >
                  {live ? (
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-60" />
                  ) : null}
                  <span
                    className={`relative inline-flex size-2.5 rounded-full ${live ? "bg-brand" : "bg-muted"}`}
                  />
                </span>
                حالت زنده {live ? "روشن" : "خاموش"}
              </button>
            ) : null}
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
            >
              بازگشت به پیشرفت من
              <span aria-hidden="true">←</span>
            </Link>
          </>
        }
      />

      {petMistake}

      {!view.adopted ? (
        <section
          aria-labelledby="pet-adoption-heading"
          data-testid="pet-adoption"
          className="grid gap-4 lg:grid-cols-[1fr_1.1fr]"
        >
          <div className="relative isolate flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-line bg-gradient-to-b from-brand-soft/60 via-surface to-surface p-6 text-center shadow-lift">
            <Carbon />
            <span
              aria-hidden="true"
              className="absolute -top-16 start-1/2 size-52 -translate-x-1/2 rounded-full bg-brand/15 blur-3xl"
            />
            <PetStageArt
              species={species}
              stage="BABY"
              reaction={reaction}
              ambient={live ? ambient : "none"}
              seq={reactionSeq}
              className="relative z-[1] min-h-40"
            />
            <p className="relative mt-2 text-xl font-bold text-ink">
              {PET_SPECIES_META[species].label}
            </p>
            <p className="relative mt-1 max-w-sm text-xs leading-6 text-muted">
              {SPECIES_BLURB[species]}
            </p>
          </div>

          <div className="rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
            <SectionHeader
              id="pet-adoption-heading"
              icon={SparklesIcon}
              title="انتخاب یک‌بارهٔ همراه"
              meta="نام و گونه بعداً عوض نمی‌شوند"
            />
            <form
              className="mt-5 space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                void send("adopt", { name, species });
              }}
            >
              <div>
                <label
                  htmlFor="pet-name"
                  className="mb-1.5 block text-sm font-bold text-ink"
                >
                  اسم همراهت چیست؟
                </label>
                <input
                  id="pet-name"
                  data-testid="pet-name-input"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="مثلاً نارنج"
                  minLength={2}
                  maxLength={20}
                  autoComplete="off"
                  required
                  className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-sm outline-none transition placeholder:text-muted focus:border-brand/50 focus:ring-2 focus:ring-brand/15"
                />
                <p className="mt-1.5 text-[11px] leading-5 text-muted">
                  بین ۲ تا ۲۰ نویسه؛ همین نام در تمام خاطره‌هایتان می‌ماند.
                </p>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-bold text-ink">
                  گونهٔ همراهت را انتخاب کن
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PET_SPECIES.map((key) => {
                    const active = species === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={`pet-adopt-species-${key}`}
                        aria-pressed={active}
                        onClick={() => {
                          setSpecies(key);
                          triggerReaction("happy");
                        }}
                        className={`relative flex min-h-28 flex-col items-center gap-1.5 overflow-hidden rounded-3xl border p-3 text-center shadow-sm transition ${
                          active
                            ? "border-brand/50 bg-gradient-to-bl from-brand-soft via-surface to-surface ring-2 ring-brand/20"
                            : "border-line bg-surface hover:-translate-y-0.5 hover:border-brand/35 hover:shadow-card"
                        }`}
                      >
                        <PetStageArt
                          species={key}
                          stage="BABY"
                          size="picker"
                          decorative
                          ambient="none"
                          showEffects={false}
                        />
                        <span className="text-sm font-bold text-ink">
                          {PET_SPECIES_META[key].label}
                        </span>
                        {active ? (
                          <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-on-brand">
                            انتخاب‌شده
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <button
                type="submit"
                data-testid="pet-adopt-submit"
                disabled={pending !== null || name.trim().length < 2}
                className={`${PRIMARY_BUTTON} w-full`}
              >
                <SparklesIcon className="size-4" />
                {pending === "adopt"
                  ? "در حال آشنا شدن…"
                  : "همراهت را انتخاب کن"}
              </button>
            </form>
          </div>
        </section>
      ) : (
        <>
          {view.absence.daysAway > 0 ? (
            <p
              data-testid="pet-absence-note"
              className="flex items-start gap-2 rounded-2xl border border-brand/25 bg-brand-soft/60 px-4 py-3 text-xs leading-6 text-brand-ink"
            >
              <span aria-hidden="true" className="mt-0.5">
                {view.absence.resting ? "🌙" : "🤍"}
              </span>
              {view.absence.note}
            </p>
          ) : null}

          <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <div className="relative isolate overflow-hidden rounded-[2rem] border border-line shadow-lift">
              <PetRoom night={view.mood === "sleepy"} />
              <div className="relative p-6 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <p className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface/85 px-3 py-1 text-[11px] font-bold text-ink-soft shadow-soft backdrop-blur">
                    <SparklesIcon className="size-3.5 text-brand" />
                    اتاق شخصی {view.name}
                  </p>
                  <span
                    aria-hidden="true"
                    className="grid size-10 place-items-center rounded-2xl border border-line bg-surface/85 text-xl shadow-soft backdrop-blur"
                    title={view.mood === "sleepy" ? "شب" : "روز"}
                  >
                    {view.mood === "sleepy" ? "🌙" : "☀️"}
                  </span>
                </div>

                <div className="relative mt-2 flex flex-col items-center text-center">
                  <div className="relative flex w-full items-end justify-center pb-5 pt-1">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 start-[14%] end-[14%] h-5 rounded-[100%] bg-gradient-to-l from-surface-3 via-surface-2 to-surface-3 ring-1 ring-inset ring-line"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 start-[18%] end-[18%] h-3 rounded-[100%] bg-brand/15 blur-lg"
                    />
                    <PetStageArt
                      species={view.species}
                      stage={view.stage}
                      reaction={reaction}
                      ambient={live && !view.absence.resting ? ambient : "none"}
                      seq={reactionSeq}
                      sleeping={view.absence.resting}
                      className="relative z-[1] min-h-40"
                    />
                  </div>

                  <PetGrowthJourney
                    species={view.species}
                    stage={view.stage}
                  />

                  <div className="mt-2 inline-flex flex-col items-center rounded-2xl border border-line-soft bg-surface/85 px-5 py-2 shadow-soft backdrop-blur">
                    <p
                      data-testid="pet-name"
                      className="text-xl font-bold text-ink"
                    >
                      {view.name}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-muted">
                      {speciesMeta.label} · مرحلهٔ {stageMeta.label}
                    </p>
                    {equipped ? (
                      <p
                        data-testid="pet-equipped-accessory"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-brand-ink"
                      >
                        <span aria-hidden="true">{equipped.glyph}</span>
                        {equipped.label}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <p
                      data-testid="pet-mood"
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-bold text-brand-ink shadow-soft"
                    >
                      <span aria-hidden="true">{moodMeta.glyph}</span>
                      {moodMeta.label}
                    </p>
                  </div>

                  {hasSpeechArea ? (
                    <div
                      aria-live="polite"
                      className="relative mt-4 min-h-16 w-full rounded-3xl border border-line bg-surface/90 px-4 py-3.5 text-sm leading-7 text-ink-soft shadow-soft backdrop-blur"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 start-1/2 size-3 -translate-x-1/2 rotate-45 border-s border-t border-line bg-surface"
                      />
                      {bubble ? (
                        <p data-testid="pet-speech" className="relative font-semibold">
                          <PetCharacter
                            species={view.species}
                            stage={view.stage}
                            pose="talk"
                            decorative
                            className="me-1.5 inline-block h-6 w-auto align-middle"
                          />
                          {bubble}
                        </p>
                      ) : note ? (
                        <p
                          data-testid="pet-studio-note"
                          className="relative text-xs text-muted"
                        >
                          {note}
                        </p>
                      ) : view.bubbleSuppressed ? (
                        <p
                          data-testid="pet-studio-note"
                          className="relative text-xs text-muted"
                        >
                          {view.muted
                            ? "همراهت در تنظیمات بی‌صدا شده است؛ حباب‌ها نمایش داده نمی‌شوند."
                            : "ساعات آرام است؛ همراهت استراحت می‌کند و حبابی نشان نمی‌دهد."}
                        </p>
                      ) : greeting ? (
                        <p
                          data-testid="pet-greeting"
                          className="relative text-xs leading-6 text-muted"
                        >
                          {greeting}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div aria-live="polite" />
                  )}

                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      disabled={pending !== null || view.bubbleSuppressed}
                      onClick={() => void send("bubble")}
                      className={PRIMARY_BUTTON}
                    >
                      <SparklesIcon className="size-3.5" />
                      {pending === "bubble" ? "در حال حرف زدن…" : "یک حرف بزن"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -end-12 -top-16 size-40 rounded-full bg-brand/10 blur-3xl"
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-brand-ink">
                      رشد با یادگیری واقعی
                    </p>
                    <p className="mt-1.5 text-sm font-bold text-ink">
                      امتیاز رشد:{" "}
                      <span className="tabular-nums" data-testid="pet-growth-score">
                        {formatFaNumber(view.growthScore)}
                      </span>
                    </p>
                  </div>
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
                    <PawIcon className="size-5" />
                  </span>
                </div>
                <ProgressBar
                  value={view.percent}
                  label="پیشرفت همراه تا مرحلهٔ بعد"
                  size="sm"
                  className="relative mt-3"
                />
                <p data-testid="pet-growth-next" className="relative mt-2 text-xs text-muted">
                  {view.nextStage
                    ? `${formatFaNumber(view.remaining)} امتیاز تا ${COMPANION_STAGE_META[view.nextStage].label}`
                    : "به بالاترین مرحله رسیده است"}
                </p>
                <p
                  data-testid="pet-today-growth"
                  className="relative mt-3 rounded-2xl bg-surface-2/70 px-3.5 py-2.5 text-[11px] leading-6 text-muted"
                >
                  امروز {formatFaNumber(view.todayGrowth)} از سقف{" "}
                  {formatFaNumber(view.dailyCap)} امتیاز رشد را از درس‌ها، کوئست‌ها
                  و پرونده‌های بسته‌شده گرفته‌اید.
                </p>
              </div>

              {view.dailyWish ? (
                <div
                  data-testid="pet-daily-wish"
                  data-wish-kind={view.dailyWish.kind}
                  className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-lg ring-1 ring-inset ring-brand/25"
                    >
                      {view.dailyWish.glyph}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-brand-ink">
                        یک آرزوی کوچک برای امروز
                      </p>
                      <p className="mt-1 text-sm font-bold text-ink">
                        {view.dailyWish.title}
                      </p>
                      <p className="mt-1 text-xs leading-6 text-muted">
                        {view.dailyWish.detail}
                      </p>
                      {view.dailyWish.href ? (
                        <Link
                          href={view.dailyWish.href}
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-brand-ink underline decoration-brand/30 underline-offset-4 transition hover:decoration-brand"
                        >
                          اگر دوست داشتی، برویم
                          <span aria-hidden="true">←</span>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              <div
                data-testid="pet-personality"
                className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-lg ring-1 ring-inset ring-accent/25"
                  >
                    {view.personality.glyph}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-accent-ink">
                      شخصیت برآمده از عادت‌های مطالعه
                    </p>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {view.personality.label}
                      <span className="ms-2 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-ink-soft ring-1 ring-inset ring-line">
                        {view.personality.trait}
                      </span>
                    </p>
                    <p className="mt-1 text-xs leading-6 text-muted">
                      {view.personality.description}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
              <div className="relative flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
                  <BoltIcon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">پاداش همراهی</p>
                  <p className="mt-1 text-xs leading-6 text-muted">
                    فقط اولین درس کامل‌شده در هر روز، و فقط وقتی همراه انتخاب شده
                    باشد. اگر به سقف XP روزانه رسیده باشی، پرداختی انجام نمی‌شود.
                  </p>
                </div>
              </div>
              <ul
                className="relative mt-4 space-y-1.5"
                data-testid="pet-bond-schedule"
              >
                {COMPANION_STAGES.map((item) => {
                  const current = item === view.stage;
                  const bonus = PET_BOND_XP[item];
                  return (
                    <li
                      key={item}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ring-1 ring-inset ${
                        current
                          ? "bg-brand-soft font-bold text-brand-ink ring-brand/30"
                          : "bg-surface-2/50 text-ink-soft ring-line"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {current ? (
                          <CheckIcon className="size-3.5 text-brand" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-line-strong"
                          />
                        )}
                        {COMPANION_STAGE_META[item].label}
                      </span>
                      <span className="tabular-nums">
                        {bonus > 0 ? (
                          <XpAmount amount={bonus} signed />
                        ) : (
                          "بدون پاداش"
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="relative mt-3 rounded-2xl bg-surface-2/70 px-3.5 py-2.5 text-xs leading-6 text-muted">
                {view.bondXp > 0 ? (
                  <>
                    همراهت امروز می‌تواند{" "}
                    <XpAmount amount={view.bondXp} signed /> به اولین درس اضافه
                    کند.
                  </>
                ) : (
                  "در مرحلهٔ اولیه هنوز پاداشی ندارد؛ با رشد همراهت بیشتر می‌شود."
                )}
              </p>
            </div>

            <section
              aria-labelledby="pet-accessories-heading"
              className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
            >
              <SectionHeader
                id="pet-accessories-heading"
                title="یادگاری‌های رشد"
                meta="اختیاری · فقط نمایشی"
              />
              <p className="mt-2 text-xs leading-6 text-muted">
                با رسیدن به هر مرحله یک یادگاری کوچک برای اتاق باز می‌شود. هیچ
                کدام محتوایی را قفل نمی‌کنند و لازم نیست چیزی را کامل کنی.
              </p>
              <ul className="mt-4 space-y-2">
                {view.accessories.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      data-testid={`pet-accessory-${item.key}`}
                      aria-pressed={item.equipped}
                      disabled={
                        pending !== null || !item.unlocked || item.equipped
                      }
                      onClick={() => equip(item.key)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-start text-xs shadow-sm transition disabled:cursor-not-allowed ${
                        item.equipped
                          ? "border-brand/45 bg-brand-soft text-brand-ink"
                          : item.unlocked
                            ? "border-line bg-surface text-ink-soft hover:border-brand/35 hover:bg-brand-soft/50"
                            : "border-line bg-surface-2/40 text-muted opacity-70"
                      }`}
                    >
                      <span aria-hidden="true" className="text-lg">
                        {item.unlocked ? item.glyph : "🔒"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5 font-bold">
                          {item.label}
                          {item.equipped ? (
                            <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-on-brand">
                              همراهت زده
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block leading-5">
                          {item.unlocked
                            ? item.description
                            : `با رسیدن به مرحلهٔ ${UNLOCK_STAGE_LABEL[item.unlockStage]} باز می‌شود.`}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {view.equippedAccessory ? (
                <button
                  type="button"
                  data-testid="pet-accessory-none"
                  disabled={pending !== null}
                  onClick={() => equip(null)}
                  className="mt-3 w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink-soft shadow-sm transition hover:border-danger/35 hover:bg-danger-soft hover:text-danger-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  برداشتن یادگاری
                </button>
              ) : null}
            </section>
          </section>

          <section
            aria-labelledby="pet-memories-heading"
            data-testid="pet-memories"
            className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
          >
            <SectionHeader
              id="pet-memories-heading"
              title="دفترچهٔ خاطره‌ها"
              meta={`${formatFaNumber(view.memories.length)} خاطرهٔ ثبت‌شده`}
            />
            {view.memories.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-4 text-xs leading-6 text-muted">
                هنوز خاطره‌ای ثبت نشده؛ اولین درس یا مرور، اولین صفحهٔ این دفترچه
                را پر می‌کند.
              </p>
            ) : (
              <ol className="relative mt-4 space-y-3 border-s border-line ps-4">
                {view.memories.map((memory) => {
                  const meta = COMPANION_MEMORY_META[memory.kind];
                  return (
                    <li
                      key={memory.id}
                      data-testid={`pet-memory-${memory.kind}`}
                      className="relative rounded-2xl border border-line bg-surface-2/50 p-3.5"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -start-[1.55rem] top-4 grid size-6 place-items-center rounded-full border border-line bg-surface text-[11px]"
                      >
                        {meta.glyph}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-muted">
                        <span className="rounded-full bg-surface px-2 py-0.5 ring-1 ring-inset ring-line">
                          {meta.label}
                        </span>
                        <time dateTime={memory.occurredAt}>
                          {memory.dateLabel}
                        </time>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-ink">
                        {memory.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-6 text-muted">
                        {memory.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}

      {mirror ? (
        <section
          aria-labelledby="pet-learning-mirror-heading"
          data-testid="pet-learning-mirror"
          data-tone={mirror.tone}
          className="relative overflow-hidden rounded-[1.75rem] border border-brand/25 bg-gradient-to-bl from-brand-soft/55 via-surface to-surface p-5 shadow-card sm:rounded-[2rem] sm:p-6"
        >
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-0 opacity-20"
          />
          <div className="relative">
            <SectionHeader
              id="pet-learning-mirror-heading"
              icon={SparklesIcon}
              title="آینهٔ یادگیری همراه"
              meta="فقط خواندنی · از فعالیت‌های ثبت‌شده"
            />
            <p className="mt-3 text-base font-bold leading-8 text-ink">
              {mirror.headline}
            </p>
            <p className="mt-1.5 max-w-3xl text-sm leading-7 text-ink-soft">
              {mirror.message}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {mirror.facts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-2xl border border-line bg-surface/80 px-3.5 py-3 shadow-soft"
                >
                  <dt className="text-[11px] font-semibold text-muted">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums text-ink">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong bg-surface/70 px-4 py-3 text-[11px] leading-6 text-muted">
              {PET_MIRROR_CAVEAT}
            </p>
          </div>
        </section>
      ) : null}

      {view.muted ? (
        <p className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-xs leading-6 text-warn-ink">
          همراهت بی‌صدا شده است. برای تغییر، از{" "}
          <Link
            href="/settings"
            className="font-bold text-warn-ink underline decoration-warn/40 underline-offset-4 transition hover:decoration-warn"
          >
            تنظیمات
          </Link>{" "}
          استفاده کن.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium leading-6 text-danger-ink"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Decorative soft glow behind the pre-adoption preview. */
function Carbon() {
  return (
    <span
      aria-hidden="true"
      className="dot-grid pointer-events-none absolute inset-0 opacity-[0.12]"
    />
  );
}
