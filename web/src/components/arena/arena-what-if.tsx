"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeftIcon, RefreshIcon, SparklesIcon } from "@/components/icons";
import {
  arenaResultPath,
  diffArenaMetrics,
  evaluateArena,
} from "@/domain/arena/engine";
import {
  formatArenaMetricDelta,
  formatArenaMetricValue,
  formatArenaNumber,
} from "@/domain/arena/format";
import type { ArenaScenario } from "@/domain/arena/types";

type ArenaWhatIfProps = {
  scenario: ArenaScenario;
  originalChoices: number[];
  originalScore: number;
};

/**
 * Deterministic "what-if" replay: the learner changes any decision and the
 * same pure engine recomputes score, verdict, profile and metrics locally.
 * Nothing is persisted and the original shared result link stays untouched.
 */
export function ArenaWhatIf({
  scenario,
  originalChoices,
  originalScore,
}: ArenaWhatIfProps) {
  const [choices, setChoices] = useState<number[]>(originalChoices);
  const original = useMemo(
    () => evaluateArena(scenario, originalChoices),
    [scenario, originalChoices],
  );
  const alternative = useMemo(
    () => evaluateArena(scenario, choices),
    [scenario, choices],
  );

  if (!original || !alternative) return null;

  const changed = choices.some(
    (choice, index) => choice !== originalChoices[index],
  );
  const scoreDelta = alternative.score - originalScore;
  const metricDeltas = diffArenaMetrics(
    scenario.metrics,
    original.metrics,
    alternative.metrics,
  ).filter((delta) => delta.delta !== 0);

  function reset() {
    setChoices(originalChoices);
  }

  return (
    <section
      data-testid="arena-what-if"
      data-changed={changed ? "true" : "false"}
      aria-labelledby="arena-what-if-title"
      className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-brand/25 bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-12 -top-16 size-44 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
            <SparklesIcon className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-xs font-bold text-brand-ink">
              بازپخش چه‌اگر
            </p>
            <h2 id="arena-what-if-title" className="mt-0.5 text-base font-bold text-ink">
              اگر تصمیم دیگری می‌گرفتی؟
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted">
              یک تصمیم را عوض کن تا همان موتور قطعی، امتیاز و شاخص‌ها را از نو
              حساب کند. چیزی ذخیره نمی‌شود.
            </p>
          </div>
        </div>
        {changed ? (
          <button
            type="button"
            onClick={reset}
            data-testid="arena-what-if-reset"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            <RefreshIcon className="size-3.5" />
            برگشت به تصمیم‌های من
          </button>
        ) : null}
      </div>

      <div className="relative mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="space-y-2.5">
          {scenario.steps.map((step, index) => {
            const current = choices[index] ?? 0;
            const isChanged = current !== originalChoices[index];
            return (
              <label
                key={step.id}
                className={`block rounded-2xl border p-3 transition ${
                  isChanged
                    ? "border-brand/45 bg-brand-soft/45"
                    : "border-line bg-surface-2/40"
                }`}
              >
                <span className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
                  <span>تصمیم {formatArenaNumber(index + 1)}</span>
                  {isChanged ? (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-ink">
                      تغییر کرد
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-xs font-bold leading-5 text-ink">
                  {step.prompt}
                </span>
                <select
                  data-testid={`arena-what-if-step-${index}`}
                  value={current}
                  onChange={(event) => {
                    const next = [...choices];
                    next[index] = Number(event.target.value);
                    setChoices(next);
                  }}
                  className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15"
                >
                  {step.options.map((option, optionIndex) => (
                    <option key={option.id} value={optionIndex}>
                      {formatArenaNumber(optionIndex + 1)}. {option.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>

        <div
          aria-live="polite"
          className="flex flex-col rounded-2xl border border-line bg-surface-2/45 p-4"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-muted">
                {changed ? "امتیاز این حالت" : "امتیاز فعلی تو"}
              </p>
              <p className="mt-1 flex items-end gap-1.5">
                <span
                  data-testid="arena-what-if-score"
                  className="text-4xl font-bold leading-none text-ink"
                >
                  {formatArenaNumber(alternative.score)}
                </span>
                <span className="mb-0.5 text-xs font-bold text-muted">از ۱۰۰</span>
              </p>
            </div>
            {changed ? (
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ring-1 ring-inset ${
                  scoreDelta > 0
                    ? "bg-accent-soft text-accent-ink ring-accent/25"
                    : scoreDelta < 0
                      ? "bg-danger-soft text-danger-ink ring-danger/25"
                      : "bg-surface text-muted ring-line"
                }`}
              >
                {scoreDelta === 0
                  ? "بدون تغییر امتیاز"
                  : `${formatArenaNumber(Math.abs(scoreDelta))} امتیاز ${
                      scoreDelta > 0 ? "بیشتر" : "کمتر"
                    }`}
              </span>
            ) : (
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-inset ring-line">
                حالت اصلی
              </span>
            )}
          </div>

          <p className="mt-3 text-sm font-bold leading-6 text-ink">
            {alternative.verdict.title}
          </p>
          <p className="mt-1 text-xs leading-6 text-muted">
            {alternative.verdict.description}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full bg-surface px-2.5 py-1 text-ink-soft ring-1 ring-inset ring-line">
              سبک: {alternative.profile.title}
            </span>
          </div>

          <div className="mt-4 flex-1 space-y-2 border-t border-line pt-3">
            <p className="text-xs font-bold text-ink-soft">
              {changed ? "تغییر شاخص‌ها نسبت به نتیجهٔ تو" : "شاخص‌های نهایی"}
            </p>
            {metricDeltas.length > 0 ? (
              <ul className="space-y-1.5">
                {metricDeltas.map((delta) => (
                  <li
                    key={delta.metricId}
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-xl bg-surface px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-ink-soft">{delta.label}</span>
                    <span
                      className={`font-bold tabular-nums ${
                        delta.improved === true
                          ? "text-accent-ink"
                          : delta.improved === false
                            ? "text-danger-ink"
                            : "text-muted"
                      }`}
                    >
                      {formatArenaMetricDelta(delta, delta.delta)}
                      <span className="ms-1.5 font-normal text-muted">
                        ({formatArenaMetricValue(delta, delta.after)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-6 text-muted">
                شاخص‌ها با تصمیم‌های فعلی یکسان‌اند.
              </p>
            )}
          </div>

          {changed ? (
            <Link
              href={arenaResultPath(scenario.slug, alternative.code)}
              data-testid="arena-what-if-open"
              className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand/35 bg-brand-soft px-4 py-2.5 text-xs font-bold text-brand-ink transition hover:border-brand/55 hover:bg-brand-soft/70"
            >
              دیدن این نتیجه به‌صورت جداگانه
              <ArrowLeftIcon className="size-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
