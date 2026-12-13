"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CheckIcon, XIcon } from "@/components/icons";
import { XpAmount } from "@/components/xp-amount";
import { TutorPanel } from "@/components/tutor-panel";
import { emitQuizOutcome } from "@/components/pet-events";
import { ShareResult } from "@/components/share-result";
import {
  PET_SPECIES_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

export type QuizQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: { id: string; text: string }[];
};

type AttemptAnswerView = {
  questionId: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
  explanation: string | null;
  feedback: { comment: string; nextStep: string; source: "ai" | "fallback" } | null;
};

type AttemptResult = {
  attemptId: string;
  score: number;
  maxScore: number;
  duplicate: boolean;
  variant: number;
  answers: AttemptAnswerView[];
  xp: {
    awarded: number;
    raw: number;
    capped: boolean;
    total: number;
    level: number;
    levelUp: boolean;
    previousBest: number;
    best: number;
    improved: boolean;
    daily: {
      awarded: number;
      activity: number;
      streakBonus: number;
      goal: number;
      streak: number;
      goalCompleted: boolean;
    };
  };
  /** Daily quests completed by this attempt (server may send an empty list). */
  quests?: { code: string; title: string; paidXp: number }[];
  /** Quests that moved from this attempt, finished or not. */
  questProgress?: {
    code: string;
    title: string;
    progress: number;
    target: number;
    completed: boolean;
  }[];
  /** Badges earned by this attempt (empty when none became eligible). */
  badges?: { code: string; title: string; description: string }[];
  /** Active pet bond XP for this attempt (null when no pet is active). */
  pet?: {
    species: PetSpecies;
    stage: PetStage;
    bonus: number;
    paid: number;
  } | null;
};

type Draft = {
  optionId: string | null;
  textAnswer: string;
};

const emptyDraft: Draft = { optionId: null, textAnswer: "" };

function isAnswered(question: QuizQuestion, draft: Draft): boolean {
  if (question.type === "SHORT_TEXT") return draft.textAnswer.trim().length > 0;
  return Boolean(draft.optionId);
}

export function QuizForm({
  courseSlug,
  lessonId,
  variant,
  variantCount,
  questions,
  nextLesson,
}: {
  courseSlug: string;
  lessonId: string;
  variant: number;
  variantCount: number;
  questions: QuizQuestion[];
  nextLesson: { slug: string; title: string } | null;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);
  const idempotencyKey = useRef<string | null>(null);

  const resultByQuestion = useMemo(() => {
    const map = new Map<string, AttemptAnswerView>();
    for (const answer of result?.answers ?? []) {
      map.set(answer.questionId, answer);
    }
    return map;
  }, [result]);

  // Quests this attempt moved but did not finish. Finished ones already have
  // their own celebration chip, so showing them twice would be noise.
  const pendingQuests = (result?.questProgress ?? []).filter(
    (quest) => !quest.completed,
  );

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
        برای این درس هنوز کوییز ساخته نشده است. محتوا را بخوان و بعداً برگرد.
      </section>
    );
  }

  function updateDraft(questionId: string, patch: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [questionId]: { ...(current[questionId] ?? emptyDraft), ...patch },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const unanswered = questions.filter((question) =>
      !isAnswered(question, drafts[question.id] ?? emptyDraft),
    );
    if (unanswered.length > 0) {
      setHighlightMissing(true);
      setError("هر سؤال را پاسخ بده و بعد ارسال کن.");
      return;
    }
    setHighlightMissing(false);

    if (!idempotencyKey.current) {
      idempotencyKey.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    setPending(true);
    try {
      const answers = questions.map((question) => {
        const draft = drafts[question.id] ?? emptyDraft;
        return question.type === "SHORT_TEXT"
          ? { questionId: question.id, textAnswer: draft.textAnswer.trim() }
          : { questionId: question.id, optionId: draft.optionId };
      });

      const response = await fetch(`/api/lessons/${lessonId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          variant,
          answers,
        }),
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | (AttemptResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "ثبت پاسخ انجام نشد. دوباره تلاش کن.");
        return;
      }

      const attempt = payload as AttemptResult;
      setResult(attempt);
      // The corner pet reacts to each answer, then says one line about the
      // overall result. Without a pet there is nothing to say.
      const ratio = attempt.score / Math.max(1, attempt.maxScore);
      const petMessage = attempt.pet
        ? attempt.score === attempt.maxScore
          ? "پت از این نتیجه ذوق کرد! 🎉"
          : ratio >= 0.7
            ? "پت بهت افتخار می‌کند؛ نزدیک بهترین نتیجه‌ات بودی."
            : "پت می‌گوید ناامید نشو؛ هر تلاش تو را قوی‌تر می‌کند."
        : undefined;
      emitQuizOutcome(
        attempt.answers.map((answer) => answer.isCorrect),
        petMessage,
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.");
    } finally {
      setPending(false);
    }
  }

  function retry() {
    setResult(null);
    setError(null);
    setDrafts({});
    idempotencyKey.current = null;
    // The server picks the next variant from the attempt count; refresh so the
    // next round (and the header XP) come from fresh data.
    router.refresh();
  }

  const answeredCount = questions.filter((question) =>
    isAnswered(question, drafts[question.id] ?? emptyDraft),
  ).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">کوییز درس</h2>
          {variantCount > 1 ? (
            <p className="mt-1 text-xs text-muted">
              نسخهٔ {variant} از {variantCount} · سؤال‌های هر دور عوض می‌شوند
            </p>
          ) : null}
        </div>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
          {answeredCount} از {questions.length} پاسخ داده شده
        </span>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      {result ? (
        <section
          aria-live="polite"
          className={`rounded-2xl border p-5 ${
            result.xp.levelUp
              ? "border-accent/40 bg-accent-soft"
              : "border-brand/30 bg-brand-soft"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted">
                نمرهٔ تو: <strong className="text-ink">{result.score}</strong> از{" "}
                <strong className="text-ink">{result.maxScore}</strong>
              </p>
              {result.xp.previousBest > 0 ? (
                <p className="mt-1 text-xs text-muted">
                  بهترین نمرهٔ قبلی‌ات: {result.xp.previousBest} از {result.maxScore}
                </p>
              ) : null}
              <p className="mt-1 text-sm text-ink-soft">
                {result.xp.awarded > 0 ? (
                  <>
                    <XpAmount amount={result.xp.awarded} signed /> گرفتی (مجموع:{" "}
                    <XpAmount amount={result.xp.total} />)
                  </>
                ) : result.xp.capped ? (
                  "به سقف XP روزانه رسیدی؛ پاداش این تلاش ذخیره نشد."
                ) : result.xp.best >= result.maxScore ? (
                  "این درس را قبلاً بی‌نقص کامل کرده‌ای؛ تکرار برای تمرین است و XP ندارد. یک درس دیگر را امتحان کن."
                ) : (
                  `این تلاش XP نداشت؛ برای XP باید از بهترین نمره‌ات (${result.xp.previousBest} از ${result.maxScore}) بهتر شوی.`
                )}
              </p>
            </div>
            <div className="text-end">
              <p className="text-sm font-bold text-ink">سطح {result.xp.level}</p>
              {result.xp.levelUp ? (
                <p className="mt-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">
                  سطح جدید! 🎉
                </p>
              ) : null}
            </div>
          </div>

          {result.xp.daily.awarded > 0 || result.xp.daily.streak > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
              {result.xp.daily.activity > 0 ? (
                <span className="rounded-full bg-surface-2 px-2.5 py-1 font-semibold text-ink-soft">
                  شروع فعالیت روز <XpAmount amount={result.xp.daily.activity} signed />
                </span>
              ) : null}
              {result.xp.daily.streakBonus > 0 ? (
                <span className="rounded-full bg-warn-soft px-2.5 py-1 font-semibold text-warn-ink">
                  ۷ روز پیوسته! <XpAmount amount={result.xp.daily.streakBonus} signed />
                </span>
              ) : null}
              {result.xp.daily.goal > 0 ? (
                <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent-ink">
                  هدف روزانه <XpAmount amount={result.xp.daily.goal} signed />
                </span>
              ) : null}
              {result.xp.daily.streak > 0 ? (
                <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-semibold text-warn-ink">
                  🔥 {result.xp.daily.streak} روز پیاپی
                </span>
              ) : null}
            </div>
          ) : null}

          {result.pet && result.pet.paid > 0 ? (
            <p
              data-testid="pet-bond-xp"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-ink"
            >
              <span aria-hidden="true">
                {PET_SPECIES_META[result.pet.species].glyph}
              </span>
              پاداش همراهی پت <XpAmount amount={result.pet.paid} signed />
            </p>
          ) : result.pet && result.pet.bonus > 0 && result.pet.paid === 0 ? (
            <p className="mt-3 text-[11px] text-muted">
              پاداش همراهی پت فقط با اولین درس هر روز پرداخت می‌شود.
            </p>
          ) : null}

          <ShareResult attemptId={result.attemptId} />

          {result.quests && result.quests.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {result.quests.map((quest) => (
                <li
                  key={quest.code}
                  data-testid={`quest-done-${quest.code}`}
                  className="rounded-full bg-accent px-2.5 py-1 font-semibold text-on-accent"
                >
                  کوئست تکمیل شد: {quest.title}
                  {quest.paidXp > 0 ? (
                    <>
                      {" "}
                      <XpAmount amount={quest.paidXp} signed />
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          {pendingQuests.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {pendingQuests.map((quest) => (
                <li
                  key={quest.code}
                  data-testid={`quest-progress-${quest.code}`}
                  className="rounded-full border border-brand/30 bg-surface px-2.5 py-1 font-semibold text-brand-ink"
                >
                  کوئست «{quest.title}»: {quest.progress} از {quest.target}
                </li>
              ))}
            </ul>
          ) : null}

          {result.badges && result.badges.length > 0 ? (
            <div
              data-testid="quiz-new-badges"
              className="mt-3 rounded-xl border border-accent/40 bg-surface/70 px-3 py-2.5"
            >
              <p className="text-xs font-bold text-accent-ink">نشان تازه! 🏅</p>
              <ul className="mt-1 space-y-0.5">
                {result.badges.map((badge) => (
                  <li key={badge.code} className="text-[11px] leading-5 text-ink-soft">
                    <span className="font-semibold text-ink">{badge.title}</span>
                    {" — "}
                    {badge.description}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.xp.capped && result.xp.awarded > 0 ? (
            <p className="mt-3 text-xs text-warn-ink">
              به سقف XP روزانه رسیدی؛ بخشی از پاداش امروز ذخیره نشد.
            </p>
          ) : null}

          {result.duplicate ? (
            <p className="mt-3 text-xs text-muted">
              این ارسال قبلاً ثبت شده بود؛ نتیجهٔ همان تلاش نمایش داده می‌شود.
            </p>
          ) : null}
        </section>
      ) : null}

      <ol className="space-y-4">
        {questions.map((question, index) => {
          const draft = drafts[question.id] ?? emptyDraft;
          const answer = resultByQuestion.get(question.id);
          const missing = highlightMissing && !isAnswered(question, draft);

          return (
            <li
              key={question.id}
              className={`rounded-2xl border bg-surface p-5 shadow-card transition ${
                missing ? "border-danger/60" : "border-line"
              }`}
            >
              <fieldset disabled={pending || Boolean(result)}>
                <legend className="w-full text-sm font-semibold leading-7 text-ink">
                  <span className="me-2.5 inline-grid size-6 place-items-center rounded-lg bg-surface-2 text-xs font-bold text-ink-soft">
                    {index + 1}
                  </span>
                  {question.prompt}
                </legend>

                {question.type === "SHORT_TEXT" ? (
                  <input
                    type="text"
                    value={draft.textAnswer}
                    onChange={(event) =>
                      updateDraft(question.id, { textAnswer: event.target.value })
                    }
                    placeholder="پاسخ کوتاه…"
                    aria-label="پاسخ کوتاه"
                    className="mt-3 min-h-12 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface-2 disabled:text-muted"
                  />
                ) : (
                  <div className="mt-3 space-y-2">
                    {question.options.map((option) => (
                      <label
                        key={option.id}
                        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/30 ${
                          answer
                            ? option.id === answer.correctOptionId
                              ? "border-accent bg-accent-soft font-semibold text-accent-ink"
                              : option.id === answer.givenOptionId
                                ? "border-danger bg-danger-soft text-danger-ink"
                                : "border-line bg-surface text-ink-soft opacity-70"
                            : "border-line bg-surface text-ink-soft hover:border-brand/50 hover:bg-brand-soft/40 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:font-semibold has-[:checked]:text-brand-ink has-[:checked]:ring-1 has-[:checked]:ring-brand/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option.id}
                          checked={draft.optionId === option.id}
                          onChange={() =>
                            updateDraft(question.id, { optionId: option.id })
                          }
                          className="size-5 shrink-0 accent-brand"
                        />
                        {option.text}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              {answer ? (
                <div
                  className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                    answer.isCorrect
                      ? "border-accent/40 bg-accent-soft text-accent-ink"
                      : "border-danger/40 bg-danger-soft text-danger-ink"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    {answer.isCorrect ? (
                      <>
                        <CheckIcon className="size-4" />
                        درست بود
                      </>
                    ) : (
                      <>
                        <XIcon className="size-4" />
                        درست نبود
                      </>
                    )}
                  </p>
                  {!answer.isCorrect ? (
                    <p className="mt-1">
                      پاسخ درست:{" "}
                      <strong>
                        {answer.correctText ??
                          question.options.find(
                            (option) => option.id === answer.correctOptionId,
                          )?.text ??
                          "—"}
                      </strong>
                    </p>
                  ) : null}
                  {answer.explanation ? (
                    <p className="mt-2 leading-7 text-ink-soft">{answer.explanation}</p>
                  ) : null}
                  {answer.feedback ? (
                    <div
                      data-testid="short-answer-feedback"
                      className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-ink-soft"
                    >
                      <p className="text-xs font-bold text-brand-ink">
                        بازخورد نوشتاری
                      </p>
                      <p className="mt-1 leading-7">{answer.feedback.comment}</p>
                      <p className="mt-1.5 text-xs leading-6 text-muted">
                        قدم بعدی: {answer.feedback.nextStep}
                      </p>
                    </div>
                  ) : null}
                  <TutorPanel
                    questionId={question.id}
                    givenOptionId={answer.givenOptionId}
                    givenText={answer.givenText}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        {result ? (
          <>
            {nextLesson ? (
              <Link
                href={`/courses/${courseSlug}/lessons/${nextLesson.slug}`}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                درس بعدی: {nextLesson.title}
              </Link>
            ) : (
              <Link
                href={`/courses/${courseSlug}`}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                بازگشت به دوره
              </Link>
            )}
            <button
              type="button"
              onClick={retry}
              className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              تمرین دوباره
            </button>
          </>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "در حال ثبت…" : "ارسال پاسخ‌ها"}
          </button>
        )}
      </div>
    </form>
  );
}
