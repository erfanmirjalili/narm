"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AiDraftQuestion } from "@/domain/authoring/validation";

/**
 * AI quiz proposal for one lesson. Generation never writes to the database;
 * the teacher must explicitly save the proposal, and the course stays a draft
 * until it is submitted for review. See docs/sprint-3.md §3.5.
 */
export function AiDraftPanel({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const [proposal, setProposal] = useState<AiDraftQuestion[] | null>(null);
  const [pending, setPending] = useState<"generate" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);

  async function call(body: Record<string, unknown>) {
    const response = await fetch("/api/authoring/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as
      | { questions?: AiDraftQuestion[]; saved?: number; error?: string }
      | null;

    if (!response.ok) {
      throw new Error(payload?.error ?? "درخواست ناموفق بود.");
    }
    return payload ?? {};
  }

  async function generate() {
    setPending("generate");
    setError(null);
    setSaved(null);
    try {
      const payload = await call({ lessonId });
      setProposal(payload.questions ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ساخت پیش‌نویس ناموفق بود.");
    } finally {
      setPending(null);
    }
  }

  async function save() {
    if (!proposal) return;
    setPending("save");
    setError(null);
    try {
      const payload = await call({ lessonId, save: true, questions: proposal });
      setSaved(payload.saved ?? proposal.length);
      setProposal(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ذخیرهٔ پیش‌نویس ناموفق بود.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-dashed border-brand/40 bg-brand-soft/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">پیش‌نویس سؤال با AI</p>
          <p className="mt-1 text-[11px] text-muted">
            پیشنهاد است؛ تا وقتی خودت ذخیره نکنی چیزی نوشته نمی‌شود و دوره منتشر
            نمی‌شود.
          </p>
        </div>
        <button
          type="button"
          data-testid={`ai-draft-generate-${lessonId}`}
          onClick={() => void generate()}
          disabled={pending !== null}
          className="rounded-xl border border-brand/40 bg-surface px-3 py-2 text-xs font-semibold text-brand-ink transition hover:bg-brand hover:text-on-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending === "generate" ? "در حال ساخت…" : "ساخت پیش‌نویس"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-xs text-danger-ink">
          {error}
        </p>
      ) : null}

      {saved !== null ? (
        <p className="mt-3 text-xs font-semibold text-accent-ink">
          {saved} سؤال به‌عنوان پیش‌نویس ذخیره شد؛ برای انتشار باید به بازبینی برود.
        </p>
      ) : null}

      {proposal ? (
        <div data-testid={`ai-draft-output-${lessonId}`} className="mt-4 space-y-3">
          {proposal.map((question, index) => (
            <div
              key={`${question.prompt}-${index}`}
              className="rounded-xl border border-line bg-surface p-3"
            >
              <p className="text-sm font-semibold text-ink">
                {index + 1}. {question.prompt}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-ink-soft">
                {question.options.map((option) => (
                  <li
                    key={option.text}
                    className={option.isCorrect ? "font-semibold text-accent-ink" : ""}
                  >
                    {option.isCorrect ? "✓ " : "• "}
                    {option.text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button
            type="button"
            data-testid={`ai-draft-save-${lessonId}`}
            onClick={() => void save()}
            disabled={pending !== null}
            className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-on-brand transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending === "save" ? "در حال ذخیره…" : "ذخیرهٔ پیش‌نویس"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
