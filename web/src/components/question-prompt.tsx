import {
  QUESTION_TYPE_LABELS,
  splitBlankPrompt,
  type QuestionTypeValue,
} from "@/domain/question-types";

/** Renders a question prompt with marked blanks highlighted for FILL_BLANK. */
export function QuestionPrompt({
  prompt,
  type,
}: {
  prompt: string;
  type: QuestionTypeValue;
}) {
  if (type !== "FILL_BLANK") return <>{prompt}</>;

  return (
    <>
      {splitBlankPrompt(prompt).map((part, index) =>
        part.kind === "blank" ? (
          <span
            key={index}
            data-testid="blank-marker"
            aria-label="جای خالی"
            className="mx-1 inline-flex min-w-16 items-center justify-center rounded-lg border-b-2 border-dashed border-brand bg-brand-soft/75 px-2.5 pb-0.5 align-baseline text-xs font-bold text-brand-ink"
          >
            ____
          </span>
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </>
  );
}

/** Small visible label that distinguishes question types in the quiz/review UI. */
export function QuestionTypeBadge({ type }: { type: QuestionTypeValue }) {
  const tone =
    type === "FILL_BLANK"
      ? "border-brand/35 bg-brand-soft text-brand-ink"
      : type === "SHORT_TEXT"
        ? "border-accent/40 bg-accent-soft text-accent-ink"
        : "border-line bg-surface-2/70 text-muted";

  return (
    <span
      data-testid={`question-type-${type}`}
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-5 ${tone}`}
    >
      {QUESTION_TYPE_LABELS[type]}
    </span>
  );
}
