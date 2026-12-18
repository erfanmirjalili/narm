"use client";

import { useState } from "react";
import { SparklesIcon } from "@/components/icons";
import {
  TUTOR_MODES,
  TUTOR_MODE_LABELS,
  type TutorMode,
  type TutorOutput,
} from "@/domain/ai/tutor-contract";

type TutorResponse = {
  output: TutorOutput;
  provider: string;
  model: string;
  cached: boolean;
  fallback: boolean;
};

/**
 * Three-mode tutor attached to an answered quiz question.
 *
 * The server validates every response before it is rendered; this component
 * only displays what the API accepted. Guide mode gets no answer text from the
 * server, so the panel cannot reveal it even if a provider misbehaves.
 */
export function TutorPanel({
  questionId,
  givenOptionId,
  givenText,
}: {
  questionId: string;
  givenOptionId: string | null;
  givenText: string | null;
}) {
  const [pendingMode, setPendingMode] = useState<TutorMode | null>(null);
  const [answer, setAnswer] = useState<TutorResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(mode: TutorMode) {
    setPendingMode(mode);
    setError(null);

    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, mode, givenOptionId, givenText }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (TutorResponse & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "Tutor پاسخ نداد. دوباره تلاش کن.");
        return;
      }

      setAnswer(payload as TutorResponse);
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setPendingMode(null);
    }
  }

  return (
    <div className="mt-4 border-t border-line/70 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
          <SparklesIcon className="size-3.5 text-brand" />
          از Tutor بپرس:
        </span>
        {TUTOR_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            data-testid={`tutor-${mode}-${questionId}`}
            onClick={() => void ask(mode)}
            disabled={pendingMode !== null}
            className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-ink-soft shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:bg-brand-soft hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
          >
            {pendingMode === mode ? "در حال پاسخ…" : TUTOR_MODE_LABELS[mode]}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-danger-ink">
          {error}
        </p>
      ) : null}

      {answer ? (
        <div
          aria-live="polite"
          data-testid={`tutor-output-${questionId}`}
          data-mode={answer.output.mode}
          data-fallback={answer.fallback ? "true" : "false"}
          className="relative mt-3 space-y-2.5 overflow-hidden rounded-2xl border border-brand/25 bg-brand-soft/50 px-4 py-3.5 text-sm"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand to-accent"
          />
          <p className="leading-7 text-ink-soft">{answer.output.explanation}</p>
          <p className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs leading-6 text-ink-soft">
            <span className="font-bold text-brand-ink">مثال: </span>
            {answer.output.example}
          </p>
          <p className="text-xs leading-6 text-muted">
            <span className="font-bold text-ink-soft">قدم بعدی: </span>
            {answer.output.nextStep}
          </p>
          {answer.fallback ? (
            <p className="rounded-lg bg-warn-soft px-2.5 py-1.5 text-[11px] text-warn-ink">
              پاسخ مدل در دسترس نبود؛ این توضیح امن از محتوای درس ساخته شد.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
