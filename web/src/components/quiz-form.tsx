"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CheckIcon, SparklesIcon, TargetIcon, XIcon } from "@/components/icons";
import { ArchitectureMotif } from "@/components/architecture-motif";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { TutorPanel } from "@/components/tutor-panel";
import { ShareResult } from "@/components/share-result";
import {
  buildConceptNext,
  conceptMisconception,
  conceptTakeaway,
} from "@/domain/learning/concept-feedback";
import {
  PET_SPECIES_META,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";
import { isTextQuestion, type QuestionTypeValue } from "@/domain/question-types";
import { QuestionPrompt, QuestionTypeBadge } from "@/components/question-prompt";

export type QuizQuestion = {
  id: string;
  type: QuestionTypeValue;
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
  misconception?: string | null;
  takeaway?: string | null;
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
  if (isTextQuestion(question.type)) return draft.textAnswer.trim().length > 0;
  return Boolean(draft.optionId);
}

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export function QuizForm({
  courseSlug,
  lessonId,
  variant,
  variantCount,
  questions,
  nextLesson,
  caseFilesEnabled = false,
  conceptualFeedbackEnabled = false,
}: {
  courseSlug: string;
  lessonId: string;
  variant: number;
  variantCount: number;
  questions: QuizQuestion[];
  nextLesson: { slug: string; title: string } | null;
  caseFilesEnabled?: boolean;
  conceptualFeedbackEnabled?: boolean;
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
      <section className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-sm text-muted">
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
        return isTextQuestion(question.type)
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
  const answeredPercent = Math.round((answeredCount / questions.length) * 100);
  const scorePercent = result
    ? Math.round((result.score / Math.max(1, result.maxScore)) * 100)
    : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border border-line bg-surface/85 p-4 shadow-card backdrop-blur sm:p-5">
        <div
          aria-hidden="true"
          className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <ArchitectureMotif
          variant="network"
          className="pointer-events-none absolute -end-8 -top-10 hidden h-40 w-auto text-brand/10 sm:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-10 -top-14 size-32 rounded-full bg-brand/15 blur-2xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_26px_-16px_color-mix(in_srgb,var(--primary)_90%,transparent)] ring-1 ring-inset ring-white/15">
            <TargetIcon className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-ink">کوییز درس</h2>
            {variantCount > 1 ? (
              <p className="mt-0.5 text-xs text-muted">
                نسخهٔ {fa(variant)} از {fa(variantCount)} · سؤال‌های هر دور عوض می‌شوند
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted">بعد از هر پاسخ، بازخورد کامل می‌گیری</p>
            )}
          </div>
        </div>

        <div className="relative min-w-44 flex-1 sm:max-w-56">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="text-muted">پیشرفت پاسخ‌ها</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-bold tabular-nums text-ink-soft ring-1 ring-inset ring-line">
              {fa(answeredCount)} از {fa(questions.length)} پاسخ داده شده
            </span>
          </div>
          <ProgressBar
            value={answeredPercent}
            label="پیشرفت پاسخ‌دهی به کوییز"
            size="sm"
            tone={answeredPercent === 100 ? "accent" : "brand"}
          />
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}

      {result ? (
        <section
          aria-live="polite"
          className={`relative isolate overflow-hidden rounded-[2rem] border p-5 shadow-lift sm:p-6 ${
 result.xp.levelUp
 ? "border-accent/45 bg-gradient-to-bl from-accent-soft via-surface to-surface"
 : "border-brand/35 bg-gradient-to-bl from-brand-soft via-surface to-surface"
 }`}
        >
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
          />
          <div
            aria-hidden="true"
            className="arcade-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <ArchitectureMotif
            variant="flow"
            className="pointer-events-none absolute -end-10 -top-8 hidden h-52 w-auto text-brand/12 sm:block"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className="grid size-20 shrink-0 place-items-center rounded-full p-1.5"
                style={{
                  background: `conic-gradient(var(--success) ${scorePercent * 3.6}deg, color-mix(in srgb, var(--success) 12%, transparent) 0deg)`,
                }}
                role="img"
                aria-label={`${fa(scorePercent)}٪ پاسخ درست`}
              >
                <div className="grid size-full place-items-center rounded-full bg-surface text-center leading-none shadow-[inset_0_0_0_1px_var(--border)]">
                  <span className="text-2xl font-bold text-ink">{fa(result.score)}</span>
                  <span className="mt-1 text-[10px] font-semibold text-muted">
                    از {fa(result.maxScore)}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-surface/80 px-2.5 py-1 text-[10px] font-bold text-brand-ink ring-1 ring-inset ring-brand/25">
                  <SparklesIcon className="size-3" />
                  {result.xp.levelUp ? "سطح جدید!" : scorePercent === 100 ? "بی‌نقص!" : "نتیجهٔ کوییز"}
                </p>
                <p className="mt-1.5 text-sm text-muted">
                  نمرهٔ تو: <strong className="text-base font-bold text-ink">{result.score}</strong> از{" "}
                  <strong className="text-base font-bold text-ink">{result.maxScore}</strong>
                </p>
                {result.xp.previousBest > 0 ? (
                  <p className="mt-1 text-xs text-muted">
                    بهترین نمرهٔ قبلی‌ات: {result.xp.previousBest} از {result.maxScore}
                  </p>
                ) : null}
                <p className="mt-1 text-sm leading-7 text-ink-soft">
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
            </div>

            <div className="shrink-0 rounded-2xl border border-line bg-surface/85 px-4 py-3 text-center shadow-sm">
              <p className="text-[10px] font-semibold text-muted">سطح تو</p>
              <p className="mt-0.5 text-2xl font-bold leading-none text-ink">{fa(result.xp.level)}</p>
              {result.xp.levelUp ? (
                <p className="mt-2 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-on-accent">
                  سطح جدید! 🎉
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-muted">در مسیر رشد</p>
              )}
            </div>
          </div>

          {result.xp.daily.awarded > 0 || result.xp.daily.streak > 0 ? (
            <div className="relative mt-4 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-4 text-[11px]">
              {result.xp.daily.activity > 0 ? (
                <span className="rounded-full bg-surface px-2.5 py-1 font-semibold text-ink-soft ring-1 ring-inset ring-line">
                  شروع فعالیت روز <XpAmount amount={result.xp.daily.activity} signed />
                </span>
              ) : null}
              {result.xp.daily.streakBonus > 0 ? (
                <span className="rounded-full bg-warn-soft px-2.5 py-1 font-bold text-warn-ink ring-1 ring-inset ring-warn/25">
                  ۷ روز پیوسته! <XpAmount amount={result.xp.daily.streakBonus} signed />
                </span>
              ) : null}
              {result.xp.daily.goal > 0 ? (
                <span className="rounded-full bg-accent-soft px-2.5 py-1 font-bold text-accent-ink ring-1 ring-inset ring-accent/25">
                  هدف روزانه <XpAmount amount={result.xp.daily.goal} signed />
                </span>
              ) : null}
              {result.xp.daily.streak > 0 ? (
                <span className="rounded-full border border-warn/25 bg-surface px-2.5 py-1 font-bold text-warn-ink">
                  🔥 {result.xp.daily.streak} روز پیاپی
                </span>
              ) : null}
            </div>
          ) : null}

          {result.pet && result.pet.paid > 0 ? (
            <p
              data-testid="pet-bond-xp"
              className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-ink ring-1 ring-inset ring-brand/20"
            >
              <span aria-hidden="true">
                {PET_SPECIES_META[result.pet.species].glyph}
              </span>
              پاداش همراهی پت <XpAmount amount={result.pet.paid} signed />
            </p>
          ) : result.pet && result.pet.bonus > 0 && result.pet.paid === 0 ? (
            <p className="relative mt-3 text-[11px] text-muted">
              پاداش همراهی پت فقط با اولین درس هر روز پرداخت می‌شود.
            </p>
          ) : null}

          <div className="relative">
            <ShareResult attemptId={result.attemptId} />
          </div>

          {result.quests && result.quests.length > 0 ? (
            <ul className="relative mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {result.quests.map((quest) => (
                <li
                  key={quest.code}
                  data-testid={`quest-done-${quest.code}`}
                  className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 font-bold text-on-accent"
                >
                  <CheckIcon className="size-3" />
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
            <ul className="relative mt-3 flex flex-wrap gap-1.5 text-[11px]">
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
              className="relative mt-3 rounded-2xl border border-accent/40 bg-surface/80 px-4 py-3"
            >
              <p className="text-xs font-bold text-accent-ink">نشان تازه! 🏅</p>
              <ul className="mt-1 space-y-0.5">
                {result.badges.map((badge) => (
                  <li key={badge.code} className="text-[11px] leading-6 text-ink-soft">
                    <span className="font-bold text-ink">{badge.title}</span>
                    {" — "}
                    {badge.description}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.xp.capped && result.xp.awarded > 0 ? (
            <p className="relative mt-3 text-xs text-warn-ink">
              به سقف XP روزانه رسیدی؛ بخشی از پاداش امروز ذخیره نشد.
            </p>
          ) : null}

          {result.duplicate ? (
            <p className="relative mt-3 text-xs text-muted">
              این ارسال قبلاً ثبت شده بود؛ نتیجهٔ همان تلاش نمایش داده می‌شود.
            </p>
          ) : null}

          {conceptualFeedbackEnabled ? (
            (() => {
              const firstWrong = result.answers.find((answer) => {
                if (answer.isCorrect) return false;
                const question = questions.find(
                  (item) => item.id === answer.questionId,
                );
                return question ? !isTextQuestion(question.type) : false;
              });
              const next = buildConceptNext({
                correct: result.score,
                total: result.maxScore,
                firstWrongQuestionId: firstWrong?.questionId ?? null,
              });
              return (
                <div
                  data-testid="concept-next"
                  className="relative mt-4 rounded-2xl border border-brand/25 bg-surface/85 px-4 py-3.5"
                >
                  <p className="text-xs font-bold text-brand-ink">
                    {next.title}
                  </p>
                  <p className="mt-1 text-sm leading-7 text-ink-soft">
                    {next.body}
                  </p>
                  {caseFilesEnabled && next.firstWrongQuestionId ? (
                    <Link
                      href={`/cases?question=${encodeURIComponent(next.firstWrongQuestionId)}&create=1`}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
                    >
                      ساختن پرونده برای این اشتباه
                      <span aria-hidden="true">←</span>
                    </Link>
                  ) : null}
                </div>
              );
            })()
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
              className={`relative overflow-hidden rounded-3xl border bg-surface p-5 shadow-card transition sm:p-6 ${
 missing
 ? "border-danger/60 ring-2 ring-danger/15"
 : answer
 ? answer.isCorrect
 ? "border-accent/45"
 : "border-danger/40"
 : "border-line hover:border-line-strong"
 }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 start-0 w-1 ${
 missing
 ? "bg-danger"
 : answer
 ? answer.isCorrect
 ? "bg-accent"
 : "bg-danger"
 : "bg-gradient-to-b from-brand to-accent"
 }`}
              />
              <fieldset disabled={pending || Boolean(result)}>
                <legend className="w-full pe-1 text-sm font-bold leading-7 text-ink sm:text-base">
                  <span
                    className={`me-2.5 inline-grid size-7 place-items-center rounded-xl text-xs font-bold ${
 answer
 ? answer.isCorrect
 ? "bg-accent-soft text-accent-ink"
 : "bg-danger-soft text-danger-ink"
 : "bg-brand-soft text-brand-ink"
 }`}
                  >
                    {fa(index + 1)}
                  </span>
                  <QuestionTypeBadge type={question.type} />
                  <span className="ms-2 inline align-middle">
                    <QuestionPrompt prompt={question.prompt} type={question.type} />
                  </span>
                </legend>

                {isTextQuestion(question.type) ? (
                  question.type === "FILL_BLANK" ? (
                    <div className="mt-4 space-y-2">
                      <input
                        type="text"
                        value={draft.textAnswer}
                        onChange={(event) =>
                          updateDraft(question.id, { textAnswer: event.target.value })
                        }
                        placeholder="پاسخ جای خالی را بنویس…"
                        aria-label="پاسخ جای خالی"
                        className="min-h-12 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-base text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted"
                      />
                      <p className="text-xs leading-6 text-muted">
                        فقط پاسخ جای خالی را بنویس؛ تفاوت حروف کوچک و بزرگ یا فاصله‌های اضافه مهم نیست.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2">
                      <textarea
                        value={draft.textAnswer}
                        onChange={(event) =>
                          updateDraft(question.id, { textAnswer: event.target.value })
                        }
                        rows={3}
                        placeholder="با کلمات خودت توضیح بده…"
                        aria-label="توضیح کوتاه"
                        className="min-h-24 w-full resize-y rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-base text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted"
                      />
                      <p className="text-xs leading-6 text-muted">
                        مفاهیم کلیدی را در پاسخ بیاور؛ نمره‌دهی قطعی و بر اساس مفاهیم پاسخ است.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="mt-4 grid gap-2.5">
                    {question.options.map((option) => (
                      <label
                        key={option.id}
                        className={`group/option flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-[0_1px_0_0_rgb(255_255_255/0.03)_inset] transition motion-safe:hover:-translate-y-px has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
 answer
 ? option.id === answer.correctOptionId
 ? "border-accent/60 bg-accent-soft font-bold text-accent-ink"
 : option.id === answer.givenOptionId
 ? "border-danger/60 bg-danger-soft text-danger-ink"
 : "border-line bg-surface text-ink-soft opacity-55"
 : "border-line bg-surface-2/40 text-ink-soft hover:border-brand/45 hover:bg-brand-soft/40 has-[:checked]:border-brand has-[:checked]:bg-gradient-to-l has-[:checked]:from-brand-soft has-[:checked]:via-brand-soft/70 has-[:checked]:to-surface has-[:checked]:font-bold has-[:checked]:text-brand-ink has-[:checked]:ring-1 has-[:checked]:ring-brand/40 has-[:checked]:shadow-[0_10px_24px_-18px_color-mix(in_srgb,var(--primary)_80%,transparent)]"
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
                        <span className="flex-1 leading-7">{option.text}</span>
                        {answer && option.id === answer.correctOptionId ? (
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
                            <CheckIcon className="size-3.5" />
                          </span>
                        ) : answer && option.id === answer.givenOptionId ? (
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger text-on-danger">
                            <XIcon className="size-3.5" />
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full bg-line-strong/60 transition group-has-[:checked]/option:bg-brand"
                          />
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              {answer ? (
                <div
                  className={`mt-5 rounded-2xl border px-4 py-4 text-sm ${
 answer.isCorrect
 ? "border-accent/40 bg-accent-soft text-accent-ink"
 : "border-danger/40 bg-danger-soft text-danger-ink"
 }`}
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    {answer.isCorrect ? (
                      <>
                        <span className="grid size-6 place-items-center rounded-full bg-accent text-on-accent">
                          <CheckIcon className="size-3.5" />
                        </span>
                        درست بود
                      </>
                    ) : (
                      <>
                        <span className="grid size-6 place-items-center rounded-full bg-danger text-on-danger">
                          <XIcon className="size-3.5" />
                        </span>
                        درست نبود
                      </>
                    )}
                  </p>
                  {!answer.isCorrect ? (
                    <p className="mt-2 leading-7">
                      پاسخ درست:{" "}
                      <strong className="rounded-lg bg-surface/70 px-2 py-0.5 text-ink">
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
                      className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3 text-ink-soft"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
                        <SparklesIcon className="size-3.5" />
                        بازخورد نوشتاری
                      </p>
                      <p className="mt-1 leading-7">{answer.feedback.comment}</p>
                      <p className="mt-1.5 text-xs leading-6 text-muted">
                        قدم بعدی: {answer.feedback.nextStep}
                      </p>
                    </div>
                  ) : null}
                  {conceptualFeedbackEnabled ? (
                    <div
                      data-testid="concept-feedback"
                      className="mt-3 space-y-2.5 rounded-2xl border border-brand/25 bg-gradient-to-bl from-brand-soft/45 via-surface to-surface px-4 py-3.5 text-ink-soft shadow-[0_1px_0_0_rgb(255_255_255/0.04)_inset]"
                    >
                      <div className="flex gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink"
                        >
                          <CheckIcon className="size-3.5" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-brand-ink">برداشت کلیدی</p>
                          <p className="mt-1 text-sm leading-7">
                            {conceptTakeaway({
                              takeaway: answer.takeaway,
                              explanation: answer.explanation,
                              correctText: answer.correctText,
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2.5 border-t border-line-soft pt-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-danger-soft text-danger-ink"
                        >
                          <XIcon className="size-3.5" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-danger-ink">اشتباه رایج</p>
                          <p className="mt-1 text-sm leading-7">
                            {conceptMisconception({
                              misconception: answer.misconception,
                              explanation: answer.explanation,
                              correctText: answer.correctText,
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="rounded-xl border border-line bg-surface-2/80 px-3 py-2.5">
                        <p className="text-xs font-bold text-ink">الان می‌توانی…</p>
                        <p className="mt-1 text-xs leading-6 text-ink-soft">
                          {answer.isCorrect
                            ? "این مفهوم را در یک سؤال تازه به کار ببری و توضیح بدهی چرا پاسخ درست است."
                            : isTextQuestion(question.type)
                              ? "این مفهوم را دوباره در درس مرور کنی و پاسخ را با کلمات خودت کامل‌تر بنویسی."
                              : "این اشتباه را در یک پروندهٔ بسته‌شده بررسی کنی تا باور درست جایگزین شود."}
                        </p>
                        {!answer.isCorrect &&
                        caseFilesEnabled &&
                        !isTextQuestion(question.type) ? (
                          <Link
                            href={`/cases?question=${encodeURIComponent(question.id)}&create=1`}
                            className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-on-brand shadow-[0_12px_26px_-16px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:bg-brand-strong"
                          >
                            ساختن پرونده برای این اشتباه
                            <span aria-hidden="true">←</span>
                          </Link>
                        ) : null}
                      </div>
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
                className="inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                درس بعدی: {nextLesson.title}
                <span aria-hidden="true">←</span>
              </Link>
            ) : (
              <Link
                href={`/courses/${courseSlug}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                بازگشت به دوره
                <span aria-hidden="true">←</span>
              </Link>
            )}
            <button
              type="button"
              onClick={retry}
              className="rounded-2xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
            >
              تمرین دوباره
            </button>
          </>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckIcon className="size-4" />
            {pending ? "در حال ثبت…" : "ارسال پاسخ‌ها"}
          </button>
        )}
      </div>
    </form>
  );
}
