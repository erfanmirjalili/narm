"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { PetAvatar, type PetReaction } from "@/components/pet-avatar";
import { usePetLive } from "@/components/use-pet-live";
import {
  PET_ACTIVITY_LABEL,
  PET_MOOD_META,
  PET_SPECIES_META,
  PET_STAGE_META,
  type PetSpecies,
  type PetView,
} from "@/domain/pet";

type PetResponse = {
  view?: PetView;
  bubble?: { text: string; event: string } | null;
  error?: string;
};

type Action = "pet" | "feed" | "play" | "bubble" | "species";

export function PetCard({ initialView }: { initialView: PetView }) {
  const [view, setView] = useState(initialView);
  const [bubble, setBubble] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [reaction, setReaction] = useState<PetReaction>("idle");
  const [reactionSeq, setReactionSeq] = useState(0);

  const species = PET_SPECIES_META[view.species];
  const stage = PET_STAGE_META[view.stage];
  const mood = PET_MOOD_META[view.mood];
  const { action: ambient } = usePetLive({ mood: view.mood });

  useEffect(() => {
    if (reaction === "idle") return;
    const timer = window.setTimeout(() => setReaction("idle"), 1100);
    return () => window.clearTimeout(timer);
  }, [reaction, reactionSeq]);

  function triggerReaction(next: PetReaction) {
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

  function changeSpecies(next: PetSpecies) {
    if (next === view.species) return;
    void send("species", { species: next });
  }

  return (
    <section
      aria-labelledby="study-pet"
      data-testid="pet-card"
      className="rounded-3xl border border-line bg-gradient-to-bl from-brand-soft via-surface to-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-widest text-brand">همراه یادگیری</p>
          <h2 id="study-pet" className="mt-1 text-lg font-bold text-ink">
            پت مطالعه
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
            پت با درس‌ها، کوئست‌ها و روزهای فعال تو رشد می‌کند و حال‌وهوایش با
            زمان روز، استریک و فعالیتت عوض می‌شود. نوازش، غذا و بازی خودشان XP
            نمی‌دهند؛ اما پتِ فعال در اولین درس هر روز یک پاداش کوچک همراهی می‌دهد.
          </p>
          <Link
            href="/pet"
            className="mt-2 inline-block text-sm font-medium text-brand-ink transition hover:text-brand"
          >
            اتاق پت و انتخاب گونه ←
          </Link>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <PetAvatar
            species={view.species}
            stage={view.stage}
            reaction={reaction}
            ambient={ambient}
            seq={reactionSeq}
            size="md"
          />
          <div>
            <p className="text-sm font-bold text-ink">{species.label}</p>
            <p className="text-xs text-muted">مرحلهٔ {stage.label}</p>
            <p
              data-testid="pet-mood"
              className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink"
            >
              <span aria-hidden="true">{mood.glyph}</span>
              {mood.label}
            </p>
            <p
              aria-hidden="true"
              data-testid="pet-activity"
              className="mt-1 max-w-36 text-[11px] leading-5 text-muted"
            >
              {PET_ACTIVITY_LABEL[ambient]}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            امتیاز مراقبت:{" "}
            <span className="tabular-nums" data-testid="pet-care-score">
              {view.careScore.toLocaleString("fa-IR")}
            </span>
          </p>
          <p className="text-xs text-muted">
            {view.nextStage
              ? `${view.remaining.toLocaleString("fa-IR")} امتیاز تا مرحلهٔ ${PET_STAGE_META[view.nextStage].label}`
              : "به بالاترین مرحله رسیده است"}
          </p>
        </div>
        <ProgressBar
          value={view.percent}
          label="پیشرفت پت تا مرحلهٔ بعد"
          size="sm"
          className="mt-2"
        />
        <p
          data-testid="pet-bond-note"
          className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-xs leading-6 text-ink-soft"
        >
          <span aria-hidden="true">🐾</span>
          <span>
            {!view.active
              ? "برای فعال‌کردن پاداش همراهی، یک بار پت را نوازش کن یا به او غذا بده."
              : view.bondXp > 0
                ? `پاداش همراهی: +${view.bondXp} XP در اولین درس هر روز (تا سقف روزانه).`
                : "پت فعال است؛ با رشدش، پاداش همراهی هم بیشتر می‌شود."}
          </span>
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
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

        {view.canChangeSpecies ? (
          <div className="ms-auto flex flex-wrap items-center gap-1.5" role="group" aria-label="انتخاب گونهٔ پت">
            <span className="text-xs text-muted">گونه:</span>
            {(Object.keys(PET_SPECIES_META) as PetSpecies[]).map((key) => {
              const item = PET_SPECIES_META[key];
              const active = view.species === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  disabled={pending !== null || active}
                  onClick={() => changeSpecies(key)}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-100 aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
                >
                  <span aria-hidden="true">{item.glyph}</span> {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="ms-auto text-xs text-muted">
            گونه پس از مرحلهٔ کوچک قفل می‌شود.
          </p>
        )}
      </div>

      <div aria-live="polite" className="mt-4 min-h-6">
        {bubble ? (
          <p
            data-testid="pet-bubble"
            className="rounded-2xl bg-brand-soft px-4 py-3 text-sm leading-7 text-brand-ink"
          >
            {species.glyph} {bubble}
          </p>
        ) : note ? (
          <p data-testid="pet-note" className="text-xs leading-6 text-muted">
            {note}
          </p>
        ) : view.bubbleSuppressed ? (
          <p data-testid="pet-note" className="text-xs leading-6 text-muted">
            {view.muted
              ? "پت در تنظیمات بی‌صدا شده است؛ حباب‌ها نمایش داده نمی‌شوند."
              : "ساعات آرام است؛ پت استراحت می‌کند و حبابی نشان نمی‌دهد."}
          </p>
        ) : !view.soundEnabled ? (
          <p className="text-xs leading-6 text-muted">
            صدای پت خاموش است؛ حباب‌ها فقط متنی نمایش داده می‌شوند.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-xs leading-6 text-danger-ink">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
