import "server-only";
import { prisma } from "@/lib/prisma";
import {
  nextPlacementQuestionId,
  normalizePlacementAnswers,
  placementAnsweredCount,
  type PlacementAnswerRecord,
} from "@/domain/placement";

export type PlacementQuestionView = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
  prompt: string;
  options: { id: string; text: string }[];
};

export type PlacementResultView = {
  score: number;
  maxScore: number;
  completedAt: Date | null;
  recommendedLesson: {
    slug: string;
    title: string;
    courseSlug: string;
  } | null;
};

export type PlacementView = {
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  answeredCount: number;
  totalQuestions: number;
  /** The question the learner should see next, or null before start / after finish. */
  currentQuestion: PlacementQuestionView | null;
  answers: PlacementAnswerRecord[];
  result: PlacementResultView | null;
};

const questionSelect = {
  id: true,
  type: true,
  prompt: true,
  options: {
    orderBy: { order: "asc" as const },
    select: { id: true, text: true },
  },
};

export async function getPlacementQuestions(): Promise<PlacementQuestionView[]> {
  return prisma.placementQuestion.findMany({
    orderBy: { order: "asc" },
    select: questionSelect,
  });
}

/** Everything the placement page needs for its three UI states. */
export async function getPlacementView(userId: string): Promise<PlacementView> {
  const [questions, saved] = await Promise.all([
    getPlacementQuestions(),
    prisma.placementResult.findUnique({
      where: { userId },
      select: {
        status: true,
        score: true,
        maxScore: true,
        answers: true,
        completedAt: true,
        recommendedLesson: {
          select: { slug: true, title: true, course: { select: { slug: true } } },
        },
      },
    }),
  ]);

  const answers = normalizePlacementAnswers(saved?.answers);
  const inProgress = saved?.status === "IN_PROGRESS";
  const nextId = inProgress ? nextPlacementQuestionId(questions, answers) : null;
  const currentQuestion = questions.find((question) => question.id === nextId) ?? null;

  return {
    status: saved?.status ?? "NOT_STARTED",
    answeredCount: placementAnsweredCount(answers),
    totalQuestions: questions.length,
    currentQuestion,
    answers,
    result:
      saved && saved.status === "COMPLETED"
        ? {
            score: saved.score,
            maxScore: saved.maxScore,
            completedAt: saved.completedAt,
            recommendedLesson: saved.recommendedLesson
              ? {
                  slug: saved.recommendedLesson.slug,
                  title: saved.recommendedLesson.title,
                  courseSlug: saved.recommendedLesson.course.slug,
                }
              : null,
          }
        : null,
  };
}

export type PlacementSummary = {
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  totalQuestions: number;
  recommendedLesson: {
    slug: string;
    title: string;
    courseSlug: string;
  } | null;
};

/** Lightweight summary for dashboard CTAs (does not load the question bank). */
export async function getPlacementSummary(userId: string): Promise<PlacementSummary> {
  const [totalQuestions, saved] = await Promise.all([
    prisma.placementQuestion.count(),
    prisma.placementResult.findUnique({
      where: { userId },
      select: {
        status: true,
        recommendedLesson: {
          select: { slug: true, title: true, course: { select: { slug: true } } },
        },
      },
    }),
  ]);

  return {
    status: saved?.status ?? "NOT_STARTED",
    totalQuestions,
    recommendedLesson: saved?.recommendedLesson
      ? {
          slug: saved.recommendedLesson.slug,
          title: saved.recommendedLesson.title,
          courseSlug: saved.recommendedLesson.course.slug,
        }
      : null,
  };
}
