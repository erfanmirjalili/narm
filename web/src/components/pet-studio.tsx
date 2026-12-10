"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { PetAvatar, type PetReaction } from "@/components/pet-avatar";
import {
  PET_BOND_XP,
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

type Action = "pet" | "feed" | "bubble" | "species";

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

  const species = PET_SPECIES_META[view.species];
  const stage = PET_STAGE_META[view.stage];

  useEffect(() => {
    if (reaction === "idle") return;
    const timer = window.setTimeout(() => setReaction("idle"), 1100);
    return () => window.clearTimeout(timer);
  }, [reaction, reactionSeq]);

  function play(next: PetReaction) {
    setReaction(next);
    setReactionSeq((value) => value + 1);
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
        play("talk");
        if (data.bubble) {
          setBubble(data.bubble.text);
        } else {
          setNote("پت الان حرف تازه‌ای ندارد؛ چند دقیقهٔ دیگر سراغش برو.");
        }
      } else if (action === "feed") {
        play("feed");
      } else {
        play("happy");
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
            پت با درس‌ها و عادت‌های تو رشد می‌کند. یک بار نوازش یا غذا او را فعال
            می‌کند؛ بعد از آن، اولین درس هر روز پاداش همراهی می‌دهد. این پاداش
            کوچک است و مثل بقیهٔ XPها به سقف روزانه احترام می‌گذارد.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
        >
          بازگشت به پیشرفت من
        </Link>
      </header>

      <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-bl from-brand-soft via-surface to-surface p-6 shadow-card">
          <div className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/20 blur-3xl" />
          <div className="relative flex flex-col items-center text-center">
            <PetAvatar
              species={view.species}
              stage={view.stage}
              reaction={reaction}
              seq={reactionSeq}
              size="lg"
              className="min-h-40"
            />
            <p className="mt-2 text-lg font-bold text-ink">{species.label}</p>
            <p className="text-xs text-muted">مرحلهٔ {stage.label}</p>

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
                <p className="text-xs text-muted">
                  {view.muted
                    ? "پت در تنظیمات بی‌صدا شده است؛ حباب‌ها نمایش داده نمی‌شوند."
                    : "ساعات آرام است؛ پت استراحت می‌کند و حبابی نشان نمی‌دهد."}
                </p>
              ) : (
                <p className="text-xs text-muted">
                  {view.active
                    ? "پت آمادهٔ وقت‌گذرانی با توست."
                    : "یک بار نوازش یا غذا، پت را فعال می‌کند."}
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
                      {PET_BOND_XP[item] > 0
                        ? `+${PET_BOND_XP[item].toLocaleString("fa-IR")} XP`
                        : "بدون پاداش"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs leading-6 text-muted">
              {!view.active
                ? "پاداش هنوز فعال نیست؛ با اولین نوازش یا غذا فعال می‌شود."
                : view.bondXp > 0
                  ? `پت فعال است و امروز می‌تواند +${view.bondXp} XP به اولین درس اضافه کند.`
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
