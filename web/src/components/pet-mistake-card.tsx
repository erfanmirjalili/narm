"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, SparklesIcon, XIcon } from "@/components/icons";
import type { PetMistakeView } from "@/server/services/pet-mistakes";

export function PetMistakeCard({
  initialView,
}: {
  initialView: PetMistakeView;
}) {
  const router = useRouter();
  const [view, setView] = useState(initialView);
  // The parent keys this component by day+misconception, so a fresh server
  // view arrives as a remount rather than a prop change on existing state.
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    initialView.selectedOptionId,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!selectedOptionId) {
      setError("یک گزینه انتخاب کن.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/pet/mistake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mistakeId: view.mistakeId,
          optionId: selectedOptionId,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { view?: PetMistakeView; error?: string }
        | null;

      if (response.status === 401) {
        router.push(
          `/login?next=${encodeURIComponent(window.location.pathname)}`,
        );
        return;
      }
      if (!response.ok || !payload?.view) {
        setError(payload?.error ?? "ثبت پاسخ انجام نشد. دوباره تلاش کن.");
        if (response.status === 409) router.refresh();
        return;
      }
      setView(payload.view);
      setSelectedOptionId(payload.view.selectedOptionId);
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setPending(false);
    }
  }

  const chosenId = view.answered ? view.selectedOptionId : selectedOptionId;
  const wasCorrect = view.answered && view.isCorrect === true;

  return (
    <section
      aria-labelledby="pet-mistake-title"
      data-testid="pet-mistake-card"
      className="relative overflow-hidden rounded-[2rem] border border-accent/30 bg-gradient-to-bl from-accent-soft/70 via-surface to-surface p-5 shadow-card sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-accent/15 blur-3xl"
      />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface/80 px-3 py-1 text-[11px] font-bold text-accent-ink">
            <SparklesIcon className="size-3.5" />
            اشتباه رایج امروز
          </p>
          <h2
            id="pet-mistake-title"
            className="mt-2 text-lg font-black text-ink sm:text-xl"
          >
            پت امروز یک باور اشتباه را با اطمینان می‌گوید
          </h2>
          <p className="mt-1 text-xs leading-6 text-muted">
            درست یا غلط بودنش را تشخیص بده. این کار فقط برای یادگیری است؛ نه XP
            دارد، نه به باند یا استریک پت اضافه می‌کند.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-muted ring-1 ring-inset ring-line">
          یک پاسخ در روز
        </span>
      </div>

      <div className="relative mt-4 rounded-2xl border border-line bg-surface/85 px-4 py-3.5 shadow-sm">
        <p className="text-[11px] font-bold text-muted">پت می‌گوید:</p>
        <p className="mt-1 text-sm font-bold leading-7 text-ink">
          «{view.claim}»
        </p>
        {view.lesson ? (
          <p className="mt-2 text-[11px] text-muted">
            مرتبط با درس:{" "}
            <span className="font-semibold text-ink-soft">
              {view.lesson.title}
            </span>
          </p>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="relative mt-4 space-y-4" noValidate>
        <fieldset disabled={pending || view.answered}>
          <legend className="text-sm font-bold leading-7 text-ink">
            {view.prompt}
          </legend>
          <div className="mt-3 grid gap-2.5">
            {view.options.map((option) => {
              const isChosen = chosenId === option.id;
              const isCorrectOption =
                view.answered && view.correctOptionId === option.id;
              const isWrongChosen =
                view.answered && isChosen && view.isCorrect === false;

              return (
                <label
                  key={option.id}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/20 ${
                    view.answered
                      ? isCorrectOption
                        ? "border-accent/60 bg-accent-soft font-bold text-accent-ink"
                        : isWrongChosen
                          ? "border-danger/60 bg-danger-soft text-danger-ink"
                          : "border-line bg-surface opacity-65"
                      : isChosen
                        ? "border-accent/60 bg-accent-soft font-bold text-accent-ink"
                        : "border-line bg-surface-2/40 text-ink-soft hover:border-accent/45 hover:bg-accent-soft/40 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:font-bold has-[:checked]:text-accent-ink"
                  } ${view.answered ? "cursor-default" : ""}`}
                >
                  <input
                    type="radio"
                    name={`pet-mistake-${view.mistakeId}`}
                    value={option.id}
                    checked={isChosen}
                    onChange={() => setSelectedOptionId(option.id)}
                    disabled={pending || view.answered}
                    className="size-4 shrink-0 accent-accent"
                  />
                  <span className="flex-1">{option.text}</span>
                  {isCorrectOption ? (
                    <CheckIcon className="size-4 shrink-0" />
                  ) : isWrongChosen ? (
                    <XIcon className="size-4 shrink-0" />
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink ring-1 ring-inset ring-danger/25"
          >
            {error}
          </p>
        ) : null}

        {!view.answered ? (
          <button
            type="submit"
            data-testid="pet-mistake-submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-black text-on-accent shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "در حال ثبت…" : "ثبت پاسخ امروز"}
          </button>
        ) : (
          <div
            aria-live="polite"
            className={`rounded-2xl border px-4 py-4 text-sm ${
              wasCorrect
                ? "border-accent/40 bg-accent-soft text-accent-ink"
                : "border-danger/40 bg-danger-soft text-danger-ink"
            }`}
          >
            <p className="flex items-center gap-2 font-black">
              {wasCorrect ? (
                <>
                  <span className="grid size-6 place-items-center rounded-full bg-accent text-on-accent">
                    <CheckIcon className="size-3.5" />
                  </span>
                  درست تشخیص دادی؛ پت امروز اشتباه می‌کرد!
                </>
              ) : (
                <>
                  <span className="grid size-6 place-items-center rounded-full bg-danger text-on-danger">
                    <XIcon className="size-3.5" />
                  </span>
                  این باور اشتباه است
                </>
              )}
            </p>
            {!wasCorrect && view.correctText ? (
              <p className="mt-2 leading-7">
                پاسخ درست:{" "}
                <strong className="rounded-lg bg-surface/70 px-2 py-0.5 text-ink">
                  {view.correctText}
                </strong>
              </p>
            ) : null}
            <p className="mt-2 leading-7 text-ink-soft">{view.explanation}</p>
            {view.takeaway ? (
              <p className="mt-2 rounded-xl bg-surface/70 px-3 py-2 text-xs font-semibold leading-6 text-ink-soft">
                برداشت کلیدی: {view.takeaway}
              </p>
            ) : null}
            <p className="mt-3 text-[11px] leading-5 text-muted">
              پاسخ امروز ثبت شد و قابل تغییر نیست. فردا یک اشتباه رایج تازه
              می‌آید.
            </p>
            {view.lesson ? (
              <Link
                href={`/courses/${view.lesson.courseSlug}/lessons/${view.lesson.slug}`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
              >
                مرور درس مرتبط
                <span aria-hidden="true">←</span>
              </Link>
            ) : null}
          </div>
        )}
      </form>
    </section>
  );
}
