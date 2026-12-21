import "server-only";
import {
  buildCauseStage,
  orderQuestionOptions,
  selectCorrectionQuestion,
  selectVerificationQuestion,
  type CaseStageValue,
  type VerificationKindValue,
} from "@/domain/learning/cases";

export type CaseQuestionData = {
  id: string;
  lessonId: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
  prompt: string;
  explanation: string | null;
  takeaway: string | null;
  misconception: string | null;
  variant: number;
  order: number;
  options: { id: string; text: string; isCorrect: boolean; order: number }[];
};

export type CaseStageView = {
  stage: CaseStageValue;
  prompt: string;
  questionType: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
  questionId: string;
  /** 1-based attempt number for this stage. */
  attempt: number;
  /** CAUSE options use `key`; question stages use `id`. */
  options: { key?: string; id?: string; text: string }[];
  verificationKind?: VerificationKindValue;
};

export type ResolvedCaseStage = {
  stage: CaseStageValue;
  question: CaseQuestionData;
  view: CaseStageView;
  verificationKind: VerificationKindValue | null;
  causeCorrectText: string | null;
};

export function resolveCaseStage(input: {
  stage: CaseStageValue;
  caseId: string;
  original: CaseQuestionData;
  lessonQuestions: readonly CaseQuestionData[];
  peerMisconceptions?: readonly (string | null | undefined)[];
  attempt: number;
}): ResolvedCaseStage {
  const { stage, caseId, original, lessonQuestions, attempt } = input;

  if (stage === "CAUSE") {
    const cause = buildCauseStage({
      seed: caseId,
      misconception: original.misconception,
      explanation: original.explanation,
      takeaway: original.takeaway,
      correctAnswerText:
        original.options.find((option) => option.isCorrect)?.text ?? null,
      peerMisconceptions: input.peerMisconceptions,
    });
    return {
      stage,
      question: original,
      verificationKind: null,
      causeCorrectText: cause.correctText,
      view: {
        stage,
        prompt: cause.prompt,
        questionType: original.type,
        questionId: original.id,
        attempt,
        options: cause.options.map((option) => ({
          key: option.key,
          text: option.text,
        })),
      },
    };
  }

  let question: CaseQuestionData;
  let isOriginal = false;
  let verificationKind: VerificationKindValue | null = null;

  if (stage === "CORRECTION") {
    const picked = selectCorrectionQuestion({
      original,
      lessonQuestions,
      variant: original.variant,
    });
    question = picked.question;
    isOriginal = picked.isOriginal;
  } else {
    const picked = selectVerificationQuestion({
      original,
      lessonQuestions,
      variant: original.variant,
    });
    question = picked.question;
    verificationKind = picked.kind;
    isOriginal = picked.kind === "RECALL";
  }

  const orderSeed =
    stage === "CORRECTION"
      ? isOriginal
        ? `correction:${caseId}:${attempt}`
        : `correction:${caseId}:${question.id}`
      : verificationKind === "RECALL"
        ? `verification:${caseId}:${attempt}`
        : `verification:${caseId}:${question.id}`;

  const ordered = orderQuestionOptions(question.options, orderSeed);

  return {
    stage,
    question,
    verificationKind,
    causeCorrectText: null,
    view: {
      stage,
      prompt: question.prompt,
      questionType: question.type,
      questionId: question.id,
      attempt,
      ...(verificationKind ? { verificationKind } : {}),
      options: ordered.map((option) => ({
        id: option.id,
        text: option.text,
      })),
    },
  };
}
