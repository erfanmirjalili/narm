"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { PetAvatar, type PetReaction } from "@/components/pet-avatar";
import { PetRoom } from "@/components/pet-room";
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
import {
  PET_MIRROR_CAVEAT,
  type PetLearningMirror,
} from "@/domain/pet-mirror";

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

const CARE_BUTTON =
  "inline-flex min-h-12 items-center gap-1.5 rounded-2xl border border-line bg-surface/90 px-4 py-2.5 text-sm font-bold text-ink-soft shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-brand/45 hover:bg-brand-soft hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

/**
 * The dedicated pet room: a large animated companion, the species gallery,
 * care actions and the bond-XP schedule. Species stays locked after SMALL, as
 * decided in ADR-029; the gallery explains that instead of hiding the choice.
 */
export function PetStudio({
  initialView,
  petMistake = null,
  mirror = null,
}: {
  initialView: PetView;
  petMistake?: ReactNode;
  mirror?: PetLearningMirror | null;
}) {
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
      <PageHeader
        eyebrow="همراه یادگیری"
        icon={PawIcon}
        title="اتاق پت"
        description="پت با درس‌ها و عادت‌های تو رشد می‌کند و حال‌وهوایش با زمان روز، استریک و فعالیتت عوض می‌شود. یک بار نوازش، غذا یا بازی او را فعال می‌کند؛ بعد از آن، اولین درس هر روز پاداش همراهی می‌دهد. این پاداش کوچک است و مثل بقیهٔ XPها به سقف روزانه احترام می‌گذارد."
        actions={
          <>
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

      <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-line shadow-lift">
          <PetRoom night={view.mood === "sleepy"} />
          <div className="relative p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface/85 px-3 py-1 text-[11px] font-bold text-ink-soft shadow-soft backdrop-blur">
              <SparklesIcon className="size-3.5 text-brand" />
              اتاق شخصی پت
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
              <span
                aria-hidden="true"
                className={`absolute bottom-4 start-8 text-lg ${live ? "pet-ball" : ""}`}
              >
                🎾
              </span>
              <PetAvatar
                species={view.species}
                stage={view.stage}
                reaction={reaction}
                ambient={live ? ambient : "none"}
                seq={reactionSeq}
                size="lg"
                className="relative z-[1] min-h-40"
              />
            </div>

            <div className="inline-flex flex-col items-center rounded-2xl border border-line-soft bg-surface/85 px-4 py-2 shadow-soft backdrop-blur">
              <p className="text-xl font-bold text-ink">{species.label}</p>
              <p className="mt-0.5 text-xs font-semibold text-muted">
                مرحلهٔ {stage.label}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <p
                data-testid="pet-mood"
                className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-bold text-brand-ink shadow-soft"
              >
                <span aria-hidden="true">{mood.glyph}</span>
                {mood.label}
              </p>
              <p
                data-testid="pet-activity"
                aria-hidden="true"
                className="rounded-full border border-line bg-surface/85 px-3 py-1 text-[11px] font-semibold text-muted shadow-soft backdrop-blur"
              >
                {activityLabel}
              </p>
            </div>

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
                  <span aria-hidden="true" className="me-1">
                    {species.glyph}
                  </span>
                  {bubble}
                </p>
              ) : note ? (
                <p data-testid="pet-studio-note" className="relative text-xs text-muted">
                  {note}
                </p>
              ) : view.bubbleSuppressed ? (
                <p data-testid="pet-studio-note" className="relative text-xs text-muted">
                  {view.muted
                    ? "پت در تنظیمات بی‌صدا شده است؛ حباب‌ها نمایش داده نمی‌شوند."
                    : "ساعات آرام است؛ پت استراحت می‌کند و حبابی نشان نمی‌دهد."}
                </p>
              ) : (
                <p className="relative text-xs leading-6 text-muted">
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
                className={CARE_BUTTON}
              >
                <span aria-hidden="true">🤍</span>
                نوازش (+۲)
              </button>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void send("feed")}
                className={CARE_BUTTON}
              >
                <span aria-hidden="true">🍎</span>
                غذا بده (+۳)
              </button>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void send("play")}
                className={CARE_BUTTON}
              >
                <span aria-hidden="true">🎾</span>
                بازی (+۲)
              </button>
              <button
                type="button"
                disabled={pending !== null || view.bubbleSuppressed}
                onClick={() => void send("bubble")}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-[0_14px_30px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:-translate-y-0.5 hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                <SparklesIcon className="size-3.5" />
                یک حرف بزن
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
                  پیوند شما
                </p>
                <p className="mt-1.5 text-sm font-bold text-ink">
                  امتیاز مراقبت:{" "}
                  <span className="tabular-nums" data-testid="pet-care-score">
                    {formatFaNumber(view.careScore)}
                  </span>
                </p>
              </div>
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
                <PawIcon className="size-5" />
              </span>
            </div>
            <ProgressBar
              value={view.percent}
              label="پیشرفت پت تا مرحلهٔ بعد"
              size="sm"
              className="relative mt-3"
            />
            <p className="relative mt-2 text-xs text-muted">
              {view.nextStage
                ? `${formatFaNumber(view.remaining)} امتیاز تا ${PET_STAGE_META[view.nextStage].label}`
                : "به بالاترین مرحله رسیده است"}
            </p>
          </div>

          <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
            <div
              aria-hidden="true"
              className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-25 [mask-image:linear-gradient(to_left,black,transparent)]"
            />
            <div className="relative flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
                <BoltIcon className="size-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">پاداش همراهی</p>
                <p className="mt-1 text-xs leading-6 text-muted">
                  فقط اولین درس کامل‌شده در هر روز، و فقط وقتی پت فعال باشد. اگر
                  به سقف XP روزانه رسیده باشی، پرداختی انجام نمی‌شود.
                </p>
              </div>
            </div>
            <ul
              className="relative mt-4 space-y-1.5"
              data-testid="pet-bond-schedule"
            >
              {PET_STAGES.map((item) => {
                const current = item === view.stage;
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
                      {PET_STAGE_META[item].label}
                    </span>
                    <span className="tabular-nums">
                      {PET_BOND_XP[item] > 0 ? (
                        <XpAmount amount={PET_BOND_XP[item]} signed />
                      ) : (
                        "بدون پاداش"
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="relative mt-3 rounded-2xl bg-surface-2/70 px-3.5 py-2.5 text-xs leading-6 text-muted">
              {!view.active
                ? "پاداش هنوز فعال نیست؛ با اولین نوازش، غذا یا بازی فعال می‌شود."
                : view.bondXp > 0
                  ? (
                      <>
                        پت فعال است و امروز می‌تواند{" "}
                        <XpAmount amount={view.bondXp} signed /> به اولین درس
                        اضافه کند.
                      </>
                    )
                  : "پت فعال است؛ با رشدش پاداش هم بیشتر می‌شود."}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pet-species-heading" className="space-y-3">
        <SectionHeader
          id="pet-species-heading"
          title="انتخاب گونه"
          meta={
            view.canChangeSpecies
              ? "تا مرحلهٔ کوچک می‌توانی گونه را عوض کنی."
              : "گونه پس از مرحلهٔ کوچک قفل می‌شود."
          }
        />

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
                  className={`relative flex h-full w-full items-center gap-3 overflow-hidden rounded-3xl border p-4 text-start shadow-sm transition disabled:cursor-not-allowed ${
 active
 ? "border-brand/50 bg-gradient-to-bl from-brand-soft via-surface to-surface ring-2 ring-brand/20"
 : "border-line bg-surface hover:-translate-y-0.5 hover:border-brand/35 hover:shadow-card"
 } ${locked && !active ? "opacity-60" : ""}`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand to-accent"
                    />
                  ) : null}
                  <span
                    className={`grid size-14 shrink-0 place-items-center rounded-2xl border ${
 active
 ? "border-brand/30 bg-brand-soft"
 : "border-line bg-surface-2/60"
 }`}
                  >
                    <PetAvatar
                      species={key}
                      stage={view.stage}
                      size="sm"
                      ambient="none"
                      showEffects={false}
                      className="shrink-0"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                      {item.label}
                      {active ? (
                        <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-on-brand">
                          انتخاب‌شده
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs leading-6 text-muted">
                      {SPECIES_BLURB[key]}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!view.canChangeSpecies ? (
          <p className="flex items-start gap-2 rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-xs leading-6 text-muted">
            <span aria-hidden="true" className="mt-0.5">
              🔒
            </span>
            پت به مرحلهٔ نوجوانی رسیده و گونه‌اش بخشی از هویت او شده است. مراقبت
            و انیمیشن‌ها همچنان در دسترس‌اند.
          </p>
        ) : null}
      </section>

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
              title="آینهٔ یادگیری پت"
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
          پت بی‌صدا شده است. برای تغییر، از{" "}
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
