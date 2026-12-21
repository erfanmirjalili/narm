"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  ClockIcon,
  LayersIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import type {
  CaseCard,
  CaseDetail,
  CasesPageData,
} from "@/server/db/cases";
import type { CaseStepOutcome } from "@/server/services/cases";

const STATUS_LABEL: Record<CaseCard["effectiveStatus"], string> = {
  CAUSE: "نیاز به علت",
  CORRECTION: "نیاز به اصلاح",
  WAITING: "در انتظار تأیید",
  VERIFICATION: "آمادهٔ تأیید",
  CLOSED: "بسته‌شده",
};

const STATUS_STYLE: Record<CaseCard["effectiveStatus"], string> = {
  CAUSE: "bg-brand-soft text-brand-ink ring-brand/25",
  CORRECTION: "bg-warn-soft text-warn-ink ring-warn/25",
  WAITING: "bg-surface-2 text-ink-soft ring-line",
  VERIFICATION: "bg-accent-soft text-accent-ink ring-accent/25",
  CLOSED: "bg-surface-2 text-muted ring-line",
};

const STAGE_LABEL: Record<"CAUSE" | "CORRECTION" | "VERIFICATION", string> = {
  CAUSE: "علت اشتباه",
  CORRECTION: "اصلاح",
  VERIFICATION: "تأیید با فاصله",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function formatDate(iso: string | null, timeZone: string): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeZone,
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function statusFor(detail: CaseDetail | null): CaseCard["effectiveStatus"] | null {
  return detail?.effectiveStatus ?? null;
}

export function CasesRunner({
  initialData,
  initialDetail,
  focusQuestionId,
  timeZone,
}: {
  initialData: CasesPageData;
  initialDetail: CaseDetail | null;
  focusQuestionId?: string | null;
  timeZone: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [detail, setDetail] = useState<CaseDetail | null>(initialDetail);
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  const [prevInitialDetail, setPrevInitialDetail] = useState(initialDetail);
  const [selected, setSelected] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<CaseStepOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const requestRef = useRef<{ signature: string; key: string } | null>(null);

  if (prevInitialData !== initialData) {
    setPrevInitialData(initialData);
    setData(initialData);
  }
  if (prevInitialDetail !== initialDetail) {
    setPrevInitialDetail(initialDetail);
    setDetail(initialDetail);
  }

  const detailSignature = `${detail?.id ?? ""}:${detail?.effectiveStatus ?? ""}:${detail?.stage?.attempt ?? ""}`;
  const [prevDetailSignature, setPrevDetailSignature] = useState(detailSignature);
  if (prevDetailSignature !== detailSignature) {
    setPrevDetailSignature(detailSignature);
    setSelected(null);
    setError(null);
  }

  const detailId = detail?.id ?? "";
  const [prevDetailId, setPrevDetailId] = useState(detailId);
  if (prevDetailId !== detailId) {
    setPrevDetailId(detailId);
    setOutcome(null);
  }

  function requestKeyFor(signature: string): string {
    if (requestRef.current?.signature === signature) {
      return requestRef.current.key;
    }
    const key =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `case-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    requestRef.current = { signature, key };
    return key;
  }

  async function createCase(questionId: string) {
    setCreatingId(questionId);
    setCreateError(null);
    try {
      const response = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { caseId?: string; caseDetail?: CaseDetail; error?: string }
        | null;
      if (!response.ok || !payload?.caseId) {
        setCreateError(payload?.error ?? "ساختن پرونده انجام نشد. دوباره تلاش کن.");
        if (response.status === 409) router.refresh();
        return;
      }
      if (payload.caseDetail) setDetail(payload.caseDetail);
      setOutcome(null);
      router.push(`/cases?case=${encodeURIComponent(payload.caseId)}`);
      router.refresh();
    } catch {
      setCreateError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setCreatingId(null);
    }
  }

  async function submitStep() {
    if (!detail || !detail.stage) return;
    setError(null);
    if (!selected) {
      setError(detail.stage.stage === "CAUSE" ? "یک علت انتخاب کن." : "یک گزینه انتخاب کن.");
      return;
    }
    const stage = detail.stage;
    const signature = `${detail.id}:${stage.stage}:${stage.attempt}:${stage.questionId}`;
    const requestId = requestKeyFor(signature);
    const body =
      stage.stage === "CAUSE"
        ? { stage: stage.stage, requestId, selectedKey: selected }
        : { stage: stage.stage, requestId, optionId: selected };

    setPending(true);
    try {
      const response = await fetch(`/api/cases/${encodeURIComponent(detail.id)}/step`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            duplicate?: boolean;
            outcome?: CaseStepOutcome;
            caseDetail?: CaseDetail | null;
            error?: string;
          }
        | null;
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      if (!response.ok || !payload?.outcome) {
        setError(payload?.error ?? "ثبت پاسخ انجام نشد. دوباره تلاش کن.");
        return;
      }
      setOutcome(payload.outcome);
      if (payload.caseDetail) setDetail(payload.caseDetail);
      setSelected(null);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setPending(false);
    }
  }

  const currentStatus = statusFor(detail);
  const stages: Array<"CAUSE" | "CORRECTION" | "VERIFICATION"> = [
    "CAUSE",
    "CORRECTION",
    "VERIFICATION",
  ];
  const stageIndex =
    currentStatus === "CLOSED"
      ? 3
      : currentStatus === "CAUSE"
        ? 0
        : currentStatus === "CORRECTION"
          ? 1
          : currentStatus === "WAITING" || currentStatus === "VERIFICATION"
            ? 2
            : 0;
  const progressPercent = Math.round((stageIndex / 3) * 100);

  const outcomeMessage = useMemo(() => {
    if (!outcome) return null;
    if (outcome.stage === "CAUSE") {
      return outcome.isCorrect
        ? "درست بود؛ پرونده به مرحلهٔ اصلاح رفت."
        : "این علت درست نبود و پرونده در مرحلهٔ علت ماند. دوباره فکر کن.";
    }
    if (outcome.stage === "CORRECTION") {
      if (!outcome.isCorrect) {
        return "پاسخ در این مرحله درست نبود؛ پرونده در مرحلهٔ اصلاح ماند.";
      }
      return `درست بود! پرونده تا ${formatDate(outcome.dueAt, timeZone)} در انتظار تأیید می‌ماند.`;
    }
    if (outcome.isCorrect) {
      return "تأیید با فاصله درست بود؛ پرونده بسته شد.";
    }
    return "تأیید با فاصله درست نبود؛ پرونده به مرحلهٔ اصلاح برگشت. بعد از اصلاح درست، موعد تازه‌ای تعیین می‌شود.";
  }, [outcome, timeZone]);

  return (
    <div className="space-y-6">
      <section
        aria-label="پرونده‌های فعال"
        className="grid gap-4 lg:grid-cols-[1.05fr_1fr]"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-xl border border-brand/20 bg-brand-soft text-brand-ink"
              >
                <LayersIcon className="size-4" />
              </span>
              پرونده‌های فعال
            </h2>
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-ink-soft ring-1 ring-inset ring-line">
              {fa(data.activeCount)} از {fa(data.maxActive)} ظرفیت
            </span>
          </div>

          {data.active.length === 0 ? (
            <div className="relative overflow-hidden rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-center shadow-card">
              <ArchitectureMotif
                variant="dossier"
                className="pointer-events-none absolute -bottom-8 -end-6 h-40 w-auto text-brand/10"
              />
              <span className="relative mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
                <TargetIcon className="size-6" />
              </span>
              <p className="relative mt-3 text-sm font-bold text-ink">
                الان پروندهٔ فعالی نداری.
              </p>
              <p className="relative mt-1 text-xs leading-6 text-muted">
                از اشتباه‌های ۱۴ روز اخیرت یکی را انتخاب کن تا در سه مرحلهٔ علت،
                اصلاح و تأیید با فاصله کامل شود.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {data.active.map((item) => {
                const active = detail?.id === item.id;
                return (
                  <li key={item.id}>
                    <Link
                      href={`/cases?case=${encodeURIComponent(item.id)}`}
                      data-testid={`case-card-${item.id}`}
                      className={`surface-lift group relative block overflow-hidden rounded-3xl border p-4 shadow-card ${
 active
 ? "border-brand/50 bg-gradient-to-bl from-brand-soft/75 via-surface to-surface"
 : "border-line bg-surface hover:border-brand/35 hover:bg-surface-2/60"
 }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-0 start-0 w-1 ${
 active
 ? "bg-gradient-to-b from-brand via-brand-strong to-accent"
 : "bg-line-strong/50"
 }`}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -end-2 top-0 h-5 w-24 rounded-b-2xl border border-t-0 border-line-soft bg-surface-2/70"
                      />
                      <div className="relative flex flex-wrap items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${STATUS_STYLE[item.effectiveStatus]}`}
                        >
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-current opacity-70"
                          />
                          {STATUS_LABEL[item.effectiveStatus]}
                        </span>
                        <span className="max-w-[60%] truncate text-[11px] text-muted">
                          {item.question.lessonTitle}
                        </span>
                      </div>
                      <p className="relative mt-2.5 line-clamp-2 text-sm font-bold leading-6 text-ink">
                        {item.question.prompt}
                      </p>
                      {item.effectiveStatus === "WAITING" ? (
                        <p className="relative mt-2 flex items-center gap-1.5 text-[11px] text-muted">
                          <ClockIcon className="size-3.5" />
                          تأیید از {formatDate(item.dueAt, timeZone)}
                        </p>
                      ) : item.effectiveStatus === "VERIFICATION" ? (
                        <p className="relative mt-2 text-[11px] font-bold text-accent-ink">
                          موعد تأیید رسیده؛ مرحلهٔ آخر را انجام بده.
                        </p>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          data-testid="case-panel"
          className="relative isolate overflow-hidden rounded-[2rem] border border-brand/30 bg-gradient-to-bl from-brand-soft/70 via-surface to-surface p-5 shadow-lift sm:p-6"
        >
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-brand/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <ArchitectureMotif
            variant="dossier"
            className="pointer-events-none absolute -bottom-14 -end-12 hidden h-56 w-auto text-brand/12 sm:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute start-5 top-0 hidden h-5 w-28 rounded-b-2xl border border-t-0 border-brand/25 bg-surface/75 backdrop-blur sm:block"
          />
          {!detail ? (
            <div className="relative py-8 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-brand-ink ring-1 ring-inset ring-line">
                <SparklesIcon className="size-6" />
              </span>
              <p className="mt-3 text-sm font-bold text-ink">
                یک پرونده را انتخاب کن یا از پایین پروندهٔ تازه بساز.
              </p>
            </div>
          ) : (
            <div className="relative space-y-4 pt-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-muted">
                    {detail.question.lessonTitle}
                  </p>
                  <h3 className="mt-0.5 text-base font-bold leading-7 text-ink">
                    {detail.question.prompt}
                  </h3>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${STATUS_STYLE[detail.effectiveStatus]}`}
                >
                  {STATUS_LABEL[detail.effectiveStatus]}
                </span>
              </div>

              <div className="rounded-2xl border border-line-soft bg-surface/65 p-3.5 backdrop-blur">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                  <span>پیشرفت پرونده</span>
                  <span className="font-bold text-ink-soft">
                    {fa(Math.min(3, stageIndex))} از {fa(3)} مرحله
                  </span>
                </div>
                <ProgressBar
                  value={progressPercent}
                  label="پیشرفت پرونده"
                  size="sm"
                  tone={detail.effectiveStatus === "CLOSED" ? "accent" : "brand"}
                />
                <ol className="relative mt-3.5 grid grid-cols-3 gap-1.5">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[16%] top-3.5 h-0.5 rounded-full bg-line"
                  >
                    <span
                      className="block h-full rounded-full bg-gradient-to-l from-brand to-accent transition-all"
                      style={{ width: `${(Math.min(2, stageIndex) / 2) * 100}%` }}
                    />
                  </span>
                  {stages.map((stage, index) => {
                    const done = index < stageIndex;
                    const current =
                      index === stageIndex && detail.effectiveStatus !== "CLOSED";
                    return (
                      <li
                        key={stage}
                        className="relative flex flex-col items-center gap-1.5 text-center"
                      >
                        <span
                          className={`relative z-[1] grid size-7 place-items-center rounded-full text-[10px] font-bold ring-4 ring-surface transition ${
 done
 ? "bg-accent text-on-accent"
 : current
 ? "bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--primary)_90%,transparent)]"
 : "bg-surface-2 text-muted ring-4 ring-surface"
 }`}
                        >
                          {done ? (
                            <CheckIcon className="size-3.5" />
                          ) : (
                            fa(index + 1)
                          )}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-5 ${
 done
 ? "text-accent-ink"
 : current
 ? "bg-brand-soft text-brand-ink"
 : "text-muted"
 }`}
                        >
                          {STAGE_LABEL[stage]}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {outcome ? (
                <div
                  aria-live="polite"
                  data-testid="case-outcome"
                  className={`rounded-2xl border px-4 py-3 text-sm leading-7 ${
 outcome.isCorrect
 ? "border-accent/40 bg-accent-soft text-accent-ink"
 : "border-danger/40 bg-danger-soft text-danger-ink"
 }`}
                >
                  <p className="font-bold">{outcomeMessage}</p>
                  {!outcome.isCorrect && outcome.correctText ? (
                    <p className="mt-1 text-ink-soft">
                      پاسخ درست:{" "}
                      <strong className="rounded-lg bg-surface/70 px-2 py-0.5 text-ink">
                        {outcome.correctText}
                      </strong>
                    </p>
                  ) : null}
                  {outcome.explanation ? (
                    <p className="mt-1 text-xs leading-6 text-ink-soft">
                      {outcome.explanation}
                    </p>
                  ) : null}
                  {outcome.closed ? (
                    <p
                      data-testid="case-reward"
                      className="mt-2 text-xs font-bold text-ink"
                    >
                      {outcome.rewardAlreadyClaimed
                        ? "پاداش بسته‌شدن برای این سؤال قبلاً دریافت شده بود؛ XP تازه‌ای پرداخت نشد."
                        : outcome.paidXp > 0 ? (
                          <>
                            <XpAmount amount={outcome.paidXp} signed /> گرفتی
                            {outcome.capped
                              ? `؛ سقف روزانه اعمال شد و از ۱۲ XP فقط ${fa(outcome.paidXp)} پرداخت شد.`
                              : "."}
                          </>
                        ) : outcome.capped ? (
                          "سقف XP امروز اجازهٔ پرداخت نداد؛ حق پاداش این سؤال مصرف شد و به روز بعد منتقل نمی‌شود."
                        ) : (
                          "XP تازه‌ای پرداخت نشد."
                        )}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {detail.effectiveStatus === "WAITING" ? (
                <div className="rounded-2xl border border-line bg-surface/85 px-4 py-4 text-sm leading-7 text-ink-soft">
                  <p className="flex items-center gap-2 font-bold text-ink">
                    <ClockIcon className="size-4 text-brand" />
                    در انتظار تأیید با فاصله
                  </p>
                  <p className="mt-1">
                    این پرونده تا{" "}
                    <strong className="text-ink">
                      {formatDate(detail.dueAt, timeZone)}
                    </strong>{" "}
                    در انتظار می‌ماند. بعد از رسیدن موعد، مرحلهٔ تأیید باز
                    می‌شود و تا آن زمان پاسخی برای این مرحله پذیرفته نیست.
                  </p>
                </div>
              ) : null}

              {detail.effectiveStatus === "CLOSED" ? (
                <div className="space-y-3">
                  <div className="relative isolate overflow-hidden rounded-2xl border border-accent/40 bg-gradient-to-bl from-accent-soft via-surface to-surface p-4 text-sm text-accent-ink shadow-soft">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -end-6 -top-8 size-28 rounded-full bg-accent/20 blur-2xl"
                    />
                    <span
                      aria-hidden="true"
                      className="seal-in pointer-events-none absolute end-3 top-3 grid size-16 -rotate-6 place-items-center rounded-full border-2 border-dashed border-accent/50 bg-surface/60 text-center text-[9px] font-bold leading-4 text-accent-ink opacity-80"
                    >
                      <span className="flex flex-col items-center gap-0.5">
                        <SparkGlyph className="size-4" />
                        بسته شد
                      </span>
                    </span>
                    <p className="relative flex items-center gap-2 pe-16 font-bold">
                      <span className="grid size-6 place-items-center rounded-full bg-accent text-on-accent">
                        <CheckIcon className="size-3.5" />
                      </span>
                      پرونده بسته شد
                    </p>
                    <p className="mt-1.5 leading-7">
                      {detail.reward
                        ? detail.reward.alreadyClaimed
                          ? "پاداش بسته‌شدن این سؤال قبلاً برای پروندهٔ دیگری پرداخت شده بود؛ این بار XP تازه‌ای پرداخت نشد."
                          : detail.reward.paidXp > 0
                            ? `این بسته‌شدن ${fa(detail.reward.paidXp)} XP پرداخت کرد${
                                detail.reward.capped
                                  ? ` (از ۱۲ XP؛ سقف روزانه اعمال شد).`
                                  : "."
                              }`
                            : detail.reward.capped
                              ? "سقف روزانه اجازهٔ پرداخت نداد؛ ۱۲ XP اسمی بود ولی چیزی پرداخت نشد و حق پاداش این سؤال مصرف شد."
                              : "پاداش این پرونده پرداخت نشد."
                        : "برای این پرونده پاداشی ثبت نشده است."}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      تاریخ بسته‌شدن: {formatDate(detail.closedAt, timeZone)}
                    </p>
                  </div>

                  <div
                    data-testid="case-mastery"
                    className="rounded-2xl border border-line bg-surface/85 px-4 py-3.5 text-sm"
                  >
                    <p className="text-[11px] font-bold text-muted">
                      وضعیت مفهومی این درس (فقط از شواهد یادگیری)
                    </p>
                    {detail.mastery && detail.mastery.evidenceCount > 0 ? (
                      <>
                        <p className="mt-1 font-bold text-ink">
                          {detail.mastery.label} · {fa(detail.mastery.score)}٪
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-muted">
                          بر پایهٔ {fa(detail.mastery.evidenceCount)} شاهد ثبت‌شده
                          {detail.mastery.delayedCorrect > 0
                            ? `، شامل ${fa(detail.mastery.delayedCorrect)} تأیید با فاصلهٔ درست`
                            : ""}
                          . این وضعیت روی XP، استریک، کوئست‌ها یا دسترسی به
                          درس‌ها اثری ندارد.
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs leading-6 text-muted">
                        هنوز شواهد کافی برای نمایش وضعیت مفهومی این درس ثبت نشده
                        است.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}

              {detail.stage ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitStep();
                  }}
                  className="space-y-4"
                  noValidate
                >
                  <fieldset disabled={pending}>
                    <legend className="text-sm font-bold leading-7 text-ink">
                      مرحلهٔ {STAGE_LABEL[detail.stage.stage]}:{" "}
                      {detail.stage.prompt}
                    </legend>
                    {detail.stage.stage === "VERIFICATION" &&
                    detail.stage.verificationKind ? (
                      <p className="mt-1 text-[11px] font-semibold text-accent-ink">
                        {detail.stage.verificationKind === "TRANSFER"
                          ? "سؤال تازه از همان درس (انتقال مفهوم)"
                          : "همان سؤال با ترتیب تازهٔ گزینه‌ها (یادآوری)"}
                      </p>
                    ) : null}
                    <div className="mt-3 grid gap-2.5">
                      {detail.stage.options.map((option, index) => {
                        const value = option.id ?? option.key ?? String(index);
                        const chosen = selected === value;
                        return (
                          <label
                            key={value}
                            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
 chosen
 ? "border-brand/60 bg-brand-soft font-bold text-brand-ink"
 : "border-line bg-surface/85 text-ink-soft hover:border-brand/45 hover:bg-brand-soft/40"
 }`}
                          >
                            <input
                              type="radio"
                              name={`case-${detail.id}-${detail.stage?.stage ?? ""}`}
                              value={value}
                              checked={chosen}
                              onChange={() => setSelected(value)}
                              disabled={pending}
                              className="size-4 shrink-0 accent-brand"
                            />
                            <span className="flex-1">{option.text}</span>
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

                  <button
                    type="submit"
                    data-testid="case-submit"
                    disabled={pending}
                    className="inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CheckIcon className="size-4" />
                    {pending ? "در حال ثبت…" : "ثبت پاسخ این مرحله"}
                  </button>
                </form>
              ) : null}
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="case-candidates-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="case-candidates-title" className="text-lg font-bold text-ink">
            اشتباه‌های آمادهٔ پرونده شدن
          </h2>
          <span className="text-xs font-medium text-muted">
            از اشتباه‌های ۱۴ روز گذشته
          </span>
        </div>

        {createError ? (
          <p
            role="alert"
            className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink ring-1 ring-inset ring-danger/25"
          >
            {createError}
          </p>
        ) : null}

        {data.candidates.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm leading-7 text-muted shadow-card">
            در ۱۴ روز گذشته اشتباه واجد شرایطی برای پرونده‌سازی نداری. بعد از یک
            کوییز با پاسخ نادرست، اشتباه‌هایت اینجا ظاهر می‌شوند.
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.candidates.map((candidate) => {
              const focused = candidate.id === focusQuestionId;
              const disabled =
                !data.canCreate || creatingId !== null;
              return (
                <li
                  key={candidate.id}
                  data-testid={`case-candidate-${candidate.id}`}
                  className={`surface-lift relative overflow-hidden rounded-3xl border bg-surface p-4 shadow-card ${
 focused
 ? "border-brand/60 ring-2 ring-brand/20"
 : "border-line"
 }`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-l from-brand/70 via-accent/60 to-transparent"
                  />
                  <p className="text-[11px] font-semibold text-muted">
                    {candidate.lessonTitle}
                  </p>
                  <p className="mt-1 text-sm font-bold leading-7 text-ink">
                    {candidate.prompt}
                  </p>
                  {candidate.rewardAlreadyClaimed ? (
                    <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-[11px] leading-5 text-warn-ink">
                      پاداش بسته‌شدن این سؤال قبلاً دریافت شده؛ پرونده قابل
                      ساختن و بستن است ولی XP تازه‌ای ندارد.
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid={`case-create-${candidate.id}`}
                      onClick={() => void createCase(candidate.id)}
                      disabled={disabled}
                      className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {creatingId === candidate.id
                        ? "در حال ساختن…"
                        : "ساختن پرونده"}
                    </button>
                    {!data.canCreate ? (
                      <span className="text-[11px] leading-5 text-muted">
                        ظرفیت {fa(data.maxActive)} پروندهٔ فعال پر است.
                      </span>
                    ) : candidate.rewardAlreadyClaimed ? (
                      <span className="text-[11px] text-muted">بدون XP</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-ink">
                        <XpAmount amount={12} /> در انتظار بستن
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {data.closed.length > 0 ? (
        <section aria-labelledby="case-history-title" className="space-y-3">
          <h2 id="case-history-title" className="text-lg font-bold text-ink">
            پرونده‌های بسته‌شدهٔ اخیر
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.closed.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/cases?case=${encodeURIComponent(item.id)}`}
                  className="block rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-brand/35"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-ink ring-1 ring-inset ring-accent/25">
                      بسته‌شده
                    </span>
                    <span className="text-[11px] text-muted">
                      {formatDate(item.closedAt, timeZone)}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-bold leading-6 text-ink">
                    {item.question.prompt}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                    <span>
                      {item.paidXp > 0
                        ? `${fa(item.paidXp)} XP پرداخت شده`
                        : "بدون XP پرداختی"}
                    </span>
                    {item.mastery && item.mastery.evidenceCount > 0 ? (
                      <span className="font-bold text-ink-soft">
                        {item.mastery.label} · {fa(item.mastery.score)}٪
                      </span>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
