"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  RefreshIcon,
  SparklesIcon,
} from "@/components/icons";
import {
  ArenaHealthStatus,
  arenaHealthBarTone,
} from "@/components/arena/arena-health-status";
import { ProgressBar } from "@/components/progress-bar";
import {
  applyArenaEffects,
  arenaMetricHealth,
  arenaResultPath,
  diffArenaMetrics,
  encodeArenaChoices,
  initialArenaMetrics,
} from "@/domain/arena/engine";
import {
  formatArenaMetricDelta,
  formatArenaMetricValue,
  formatArenaNumber,
  formatArenaPercent,
} from "@/domain/arena/format";
import type {
  ArenaMetricDelta,
  ArenaMetrics,
  ArenaScenario,
} from "@/domain/arena/types";

type StepOutcome = {
  stepId: string;
  prompt: string;
  optionLabel: string;
  outcome: string;
  deltas: ArenaMetricDelta[];
};

function MetricRow({
  scenario,
  metricId,
  metrics,
}: {
  scenario: ArenaScenario;
  metricId: ArenaScenario["metrics"][number]["id"];
  metrics: ArenaMetrics;
}) {
  const definition = scenario.metrics.find((metric) => metric.id === metricId)!;
  const value = metrics[metricId];
  const health = Math.round(arenaMetricHealth(definition, value) * 100);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink-soft">
          {definition.label}
        </span>
        <span className="text-xs font-bold text-ink">
          {formatArenaMetricValue(definition, value)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`سلامت ${definition.label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={health}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(2_6_23/0.18)]"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${arenaHealthBarTone(health)}`}
          style={{ width: `${health}%` }}
        />
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted">
        <span>سلامت شبیه‌سازی: {formatArenaPercent(health)}</span>
        <span aria-hidden="true">·</span>
        <ArenaHealthStatus health={health} />
      </p>
    </div>
  );
}

export function ArenaRunner({
  scenario,
  autoSave = false,
}: {
  scenario: ArenaScenario;
  autoSave?: boolean;
}) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [metrics, setMetrics] = useState<ArenaMetrics>(() =>
    initialArenaMetrics(scenario),
  );
  const [choices, setChoices] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<StepOutcome | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const legendRef = useRef<HTMLLegendElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const cancelRestartRef = useRef<HTMLButtonElement>(null);
  const sidebarRestartRef = useRef<HTMLButtonElement>(null);
  const focusPromptRef = useRef(false);

  const step = scenario.steps[stepIndex]!;
  const isLast = stepIndex === scenario.steps.length - 1;
  const finished = choices.length === scenario.steps.length;
  const progress = ((stepIndex + (outcome ? 1 : 0)) / scenario.steps.length) * 100;
  const hasProgress = choices.length > 0 || outcome !== null || selected !== null;

  // Move focus to the primary next action once a decision is recorded, so a
  // keyboard/screen-reader user lands on the logical continuation without
  // hunting for it. The outcome itself is announced by the live region above.
  useEffect(() => {
    if (outcome) nextButtonRef.current?.focus();
  }, [outcome]);

  // After advancing or restarting, focus the new step prompt so its text is
  // announced as the next thing to act on.
  useEffect(() => {
    if (!outcome && focusPromptRef.current) {
      focusPromptRef.current = false;
      legendRef.current?.focus();
    }
  });

  useEffect(() => {
    if (confirmRestart) cancelRestartRef.current?.focus();
  }, [confirmRestart]);

  function submitDecision() {
    if (selected === null || outcome) return;
    const option = step.options[selected];
    if (!option) return;

    const before = metrics;
    const after = applyArenaEffects(scenario.metrics, before, option.effects);
    const nextChoices = [...choices, selected];

    setChoices(nextChoices);
    setMetrics(after);
    setOutcome({
      stepId: step.id,
      prompt: step.prompt,
      optionLabel: option.label,
      outcome: option.outcome,
      deltas: diffArenaMetrics(scenario.metrics, before, after).filter(
        (delta) => delta.delta !== 0,
      ),
    });
  }

  async function advance() {
    if (!outcome || saving) return;

    if (isLast) {
      const code = encodeArenaChoices(scenario, choices);
      if (!code) return;

      if (autoSave) {
        if (submittedRef.current) return;
        submittedRef.current = true;
        setSaving(true);
        setSaveError(null);
        try {
          const response = await fetch("/api/arena/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scenarioSlug: scenario.slug, code }),
          });
          if (!response.ok) {
            let message = "ذخیرهٔ خودکار نتیجه انجام نشد. دوباره تلاش کن.";
            try {
              const payload = (await response.json()) as { error?: unknown };
              if (typeof payload.error === "string" && payload.error.trim()) {
                message = payload.error;
              }
            } catch {
              // Keep the generic message when the body is not JSON.
            }
            submittedRef.current = false;
            setSaveError(message);
            setSaving(false);
            return;
          }
        } catch {
          submittedRef.current = false;
          setSaveError(
            "ارتباط برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.",
          );
          setSaving(false);
          return;
        }
        setSaving(false);
        router.push(arenaResultPath(scenario.slug, code));
        return;
      }

      if (!submittedRef.current) {
        submittedRef.current = true;
        // Anonymous weekly aggregate only; failure never blocks the result.
        void fetch("/api/arena/plays", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioSlug: scenario.slug, code }),
          keepalive: true,
        }).catch(() => {});
      }
      router.push(arenaResultPath(scenario.slug, code));
      return;
    }

    focusPromptRef.current = true;
    setStepIndex((index) => index + 1);
    setSelected(null);
    setOutcome(null);
  }

  function restart() {
    setConfirmRestart(false);
    setStepIndex(0);
    setSelected(null);
    setChoices([]);
    setMetrics(initialArenaMetrics(scenario));
    setOutcome(null);
    setSaving(false);
    setSaveError(null);
    submittedRef.current = false;
    focusPromptRef.current = true;
  }

  /**
   * Restarting throws away every recorded decision, so only ask when there is
   * something to lose. An untouched scenario resets immediately.
   */
  function requestRestart() {
    if (hasProgress) {
      setConfirmRestart(true);
      return;
    }
    restart();
  }

  function cancelRestart() {
    setConfirmRestart(false);
    requestAnimationFrame(() => sidebarRestartRef.current?.focus());
  }

  return (
    <div
      data-testid="arena-runner"
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
    >
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-20 -top-24 size-56 rounded-full bg-brand/10 blur-3xl"
        />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <SparklesIcon className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-brand-ink">
                  تصمیم {formatArenaNumber(stepIndex + 1)} از{" "}
                  {formatArenaNumber(scenario.steps.length)}
                </p>
                <p className="text-[10px] text-muted">{scenario.title}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-[10px] font-semibold text-muted">
              <ClockIcon className="size-3" />
              بدون زمان‌سنج
            </span>
          </div>

          <div className="mt-4">
            <ProgressBar
              value={progress}
              label="پیشرفت سناریو"
              tone="brand"
              size="sm"
            />
          </div>

          <div aria-live="polite" className="mt-6">
            {outcome ? (
              <div
                role="status"
                data-testid="arena-outcome"
                className="rounded-2xl border border-brand/25 bg-brand-soft/60 p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-lg bg-brand text-on-brand">
                    <CheckIcon className="size-3.5" />
                  </span>
                  <p className="text-xs font-bold text-brand-ink">
                    تصمیم ثبت شد: {outcome.optionLabel}
                  </p>
                </div>
                <p className="mt-3 text-sm leading-7 text-ink-soft">
                  {outcome.outcome}
                </p>
                {outcome.deltas.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {outcome.deltas.map((delta) => (
                      <li
                        key={delta.metricId}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${
                          delta.improved === true
                            ? "bg-accent-soft text-accent-ink ring-accent/25"
                            : delta.improved === false
                              ? "bg-danger-soft text-danger-ink ring-danger/25"
                              : "bg-surface-2 text-muted ring-line"
                        }`}
                      >
                        {delta.label}: {formatArenaMetricDelta(delta, delta.delta)}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {saveError ? (
                  <p
                    role="alert"
                    data-testid="arena-save-error"
                    className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs font-semibold leading-6 text-danger-ink ring-1 ring-inset ring-danger/25"
                  >
                    {saveError}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    ref={nextButtonRef}
                    type="button"
                    onClick={advance}
                    disabled={saving}
                    aria-busy={saving || undefined}
                    className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-wait disabled:opacity-70"
                  >
                    {saving
                      ? "در حال ذخیرهٔ نتیجه…"
                      : isLast
                        ? "دیدن نتیجه"
                        : "تصمیم بعدی"}
                    <ArrowLeftIcon className="size-4" />
                  </button>
                  {!isLast ? (
                    <button
                      type="button"
                      onClick={requestRestart}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
                    >
                      <RefreshIcon className="size-3.5" />
                      شروع دوباره
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submitDecision();
                }}
              >
                <fieldset>
                  <legend
                    ref={legendRef}
                    tabIndex={-1}
                    className="text-lg font-bold leading-8 text-ink outline-none sm:text-xl"
                  >
                    {step.prompt}
                  </legend>
                  {step.context ? (
                    <p className="mt-2 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-3.5 py-2.5 text-xs leading-6 text-muted">
                      {step.context}
                    </p>
                  ) : null}

                  <div className="mt-4 space-y-2.5">
                    {step.options.map((option, index) => (
                      <label key={option.id} className="block cursor-pointer">
                        <input
                          type="radio"
                          name={`arena-step-${step.id}`}
                          value={index}
                          checked={selected === index}
                          onChange={() => setSelected(index)}
                          className="peer sr-only"
                        />
                        <span className="flex min-h-14 items-start gap-3 rounded-2xl border border-line bg-surface-2/40 p-3.5 text-start transition peer-checked:border-brand peer-checked:bg-brand-soft/70 peer-checked:ring-2 peer-checked:ring-brand/20 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand hover:border-line-strong hover:bg-surface-2">
                          <span
                            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold ${
                              selected === index
                                ? "border-brand bg-brand text-on-brand"
                                : "border-line-strong bg-surface text-muted"
                            }`}
                          >
                            {selected === index ? (
                              <CheckIcon className="size-3" />
                            ) : (
                              formatArenaNumber(index + 1)
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-bold text-ink">
                              {option.label}
                            </span>
                            <span className="mt-0.5 block text-xs leading-6 text-muted">
                              {option.description}
                            </span>
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={selected === null}
                    className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition enabled:hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-surface-3 disabled:text-muted"
                  >
                    ثبت این تصمیم
                    <ArrowLeftIcon className="size-4" />
                  </button>
                  <p className="text-xs text-muted">
                    هر انتخاب یک معامله دارد؛ گزینهٔ «بی‌نقص» وجود ندارد.
                  </p>
                </div>
              </form>
            )}
          </div>

          {confirmRestart ? (
            <div
              role="group"
              aria-label="تأیید شروع دوباره"
              data-testid="arena-restart-confirm"
              className="relative mt-4 rounded-2xl border border-warn/35 bg-warn-soft p-3.5"
            >
              <p className="text-xs font-bold leading-6 text-warn-ink">
                با شروع دوباره، تصمیم‌های این دور پاک می‌شود. مطمئنی؟
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  ref={cancelRestartRef}
                  type="button"
                  onClick={cancelRestart}
                  className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 py-2 text-xs font-bold text-ink transition hover:border-line-strong hover:bg-surface-2"
                >
                  ادامهٔ همین دور
                </button>
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-warn px-4 py-2 text-xs font-bold text-on-warning transition hover:opacity-90"
                >
                  <RefreshIcon className="size-3.5" />
                  بله، شروع دوباره
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <aside className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-20"
        />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">وضعیت سیستم</h2>
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-muted">
              {finished ? "نهایی" : "زنده"}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-6 text-muted">
            شاخص‌های شبیه‌سازی بعد از هر تصمیم به‌روز می‌شوند.
          </p>

          <div className="mt-4 space-y-4">
            {scenario.metrics.map((metric) => (
              <MetricRow
                key={metric.id}
                scenario={scenario}
                metricId={metric.id}
                metrics={metrics}
              />
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-surface-2/40 p-3 text-[11px] leading-6 text-muted">
            {autoSave
              ? "نتیجه پس از پایان به‌طور خودکار در پروفایل آرنای تو ذخیره می‌شود؛ هیچ XP، استریک یا پتی تغییر نمی‌کند."
              : "امتیاز نهایی از همین شاخص‌ها ساخته می‌شود؛ هیچ XP، استریک یا پتی تغییر نمی‌کند."}
          </div>

          <button
            ref={sidebarRestartRef}
            type="button"
            onClick={requestRestart}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-muted transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            <RefreshIcon className="size-3.5" />
            شروع دوبارهٔ سناریو
          </button>
        </div>
      </aside>
    </div>
  );
}
