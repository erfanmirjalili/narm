import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, CourseStatus } from "@prisma/client";
import { BADGE_DEFINITIONS } from "../src/domain/gamification/badges";
import {
  PET_REACTION_CODES,
  PET_REACTION_SEED,
} from "../src/domain/pet-reactions";
import { course, placementQuestions } from "./seed-data";
import type { SeedQuestion } from "./seed-data";
import { PET_MISTAKE_SEED } from "./pet-mistakes";

const prisma = new PrismaClient();

/**
 * Stable IDs keep questions and options alive across seed runs. Replacing
 * questions with `deleteMany` used to cascade-delete every attempt and answer
 * that referenced them, so re-seeding wiped real learner progress.
 */
function questionId(lessonSlug: string, variant: number, order: number): string {
  return `q_${lessonSlug}_v${variant}_${order}`;
}

function optionId(questionId: string, order: number): string {
  return `o_${questionId}_${order}`;
}

async function main() {
  console.log("Seeding database...");

  const savedCourse = await prisma.course.upsert({
    where: { slug: course.slug },
    update: {
      title: course.title,
      description: course.description,
      status: CourseStatus.PUBLISHED,
    },
    create: {
      slug: course.slug,
      title: course.title,
      description: course.description,
      status: CourseStatus.PUBLISHED,
    },
  });

  const lessonIdBySlug = new Map<string, string>();

  for (const lesson of course.lessons) {
    const savedLesson = await prisma.lesson.upsert({
      where: {
        courseId_slug: {
          courseId: savedCourse.id,
          slug: lesson.slug,
        },
      },
      update: {
        title: lesson.title,
        content: lesson.content,
        order: lesson.order,
        xpReward: lesson.xpReward,
      },
      create: {
        courseId: savedCourse.id,
        slug: lesson.slug,
        title: lesson.title,
        content: lesson.content,
        order: lesson.order,
        xpReward: lesson.xpReward,
      },
    });
    lessonIdBySlug.set(lesson.slug, savedLesson.id);

    const keepQuestionIds: string[] = [];

    for (const question of lesson.questions as SeedQuestion[]) {
      const variant = question.variant ?? 1;
      const questionKey = questionId(lesson.slug, variant, question.order);
      keepQuestionIds.push(questionKey);

      await prisma.question.upsert({
        where: { id: questionKey },
        update: {
          lessonId: savedLesson.id,
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation,
          misconception: question.misconception ?? null,
          takeaway: question.takeaway ?? null,
          order: question.order,
          variant,
          acceptedAnswers: question.acceptedAnswers ?? [],
          keyConcepts: question.keyConcepts ?? [],
        },
        create: {
          id: questionKey,
          lessonId: savedLesson.id,
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation,
          misconception: question.misconception ?? null,
          takeaway: question.takeaway ?? null,
          order: question.order,
          variant,
          acceptedAnswers: question.acceptedAnswers ?? [],
          keyConcepts: question.keyConcepts ?? [],
        },
      });

      const keepOptionIds: string[] = [];

      for (const option of question.options) {
        const optionKey = optionId(questionKey, option.order);
        keepOptionIds.push(optionKey);

        await prisma.option.upsert({
          where: { id: optionKey },
          update: {
            questionId: questionKey,
            text: option.text,
            isCorrect: option.isCorrect,
            order: option.order,
          },
          create: {
            id: optionKey,
            questionId: questionKey,
            text: option.text,
            isCorrect: option.isCorrect,
            order: option.order,
          },
        });
      }

      if (keepOptionIds.length > 0) {
        await prisma.option.deleteMany({
          where: { questionId: questionKey, id: { notIn: keepOptionIds } },
        });
      }
    }

    // Only remove questions that are no longer in the seed. This is the one
    // case where attempts can still be cascaded away, so content deletion
    // should go through a migration or an explicit review.
    if (keepQuestionIds.length > 0) {
      await prisma.question.deleteMany({
        where: { lessonId: savedLesson.id, id: { notIn: keepQuestionIds } },
      });
    }

    console.log(`  - lesson "${lesson.title}" ready`);
  }

  // Placement questions live in their own bank. Stable IDs keep the upsert
  // idempotent; nothing references them except the stored answer JSON.
  console.log("Seeding placement questions...");
  const keepPlacementQuestionIds: string[] = [];

  for (const question of placementQuestions) {
    keepPlacementQuestionIds.push(question.id);

    await prisma.placementQuestion.upsert({
      where: { id: question.id },
      update: {
        type: question.type,
        prompt: question.prompt,
        explanation: question.explanation,
        difficulty: question.difficulty,
        order: question.order,
      },
      create: {
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        explanation: question.explanation,
        difficulty: question.difficulty,
        order: question.order,
      },
    });

    const keepOptionIds: string[] = [];
    for (const option of question.options) {
      const optionKey = `${question.id}__o${option.order}`;
      keepOptionIds.push(optionKey);

      await prisma.placementOption.upsert({
        where: { id: optionKey },
        update: {
          questionId: question.id,
          text: option.text,
          isCorrect: option.isCorrect,
          order: option.order,
        },
        create: {
          id: optionKey,
          questionId: question.id,
          text: option.text,
          isCorrect: option.isCorrect,
          order: option.order,
        },
      });
    }

    await prisma.placementOption.deleteMany({
      where: { questionId: question.id, id: { notIn: keepOptionIds } },
    });
  }

  await prisma.placementQuestion.deleteMany({
    where: { id: { notIn: keepPlacementQuestionIds } },
  });
  console.log(`  - ${placementQuestions.length} placement questions ready`);

  // Badges are data: the same definitions the evaluator reads, upserted by a
  // stable code so re-seeding never duplicates or re-dates an award.
  for (const badge of BADGE_DEFINITIONS) {
    await prisma.badge.upsert({
      where: { code: badge.code },
      update: {
        title: badge.title,
        description: badge.description,
        criteria: badge.criteria,
        threshold: badge.threshold,
        order: badge.order,
        active: true,
      },
      create: {
        code: badge.code,
        title: badge.title,
        description: badge.description,
        criteria: badge.criteria,
        threshold: badge.threshold,
        order: badge.order,
        active: true,
      },
    });
  }
  console.log(`  - ${BADGE_DEFINITIONS.length} badges ready`);

  // Pet reactions are seeded data, upserted by a stable code. Two variants per
  // species × stage × event let the deterministic picker avoid a repeat.
  for (const reaction of PET_REACTION_SEED) {
    await prisma.petReaction.upsert({
      where: { code: reaction.code },
      update: {
        species: reaction.species,
        stage: reaction.stage,
        event: reaction.event,
        text: reaction.text,
        weight: reaction.weight,
      },
      create: reaction,
    });
  }
  await prisma.petReaction.deleteMany({
    where: { code: { notIn: PET_REACTION_CODES } },
  });
  console.log(`  - ${PET_REACTION_SEED.length} pet reactions ready`);

  // Educational pet misconceptions: stable ids make the seed idempotent and
  // preserve existing PetMistakeDay history; options are upserted by stable ids.
  for (const mistake of PET_MISTAKE_SEED) {
    const lessonId = mistake.lessonSlug
      ? lessonIdBySlug.get(mistake.lessonSlug) ?? null
      : null;

    await prisma.petMistake.upsert({
      where: { id: mistake.id },
      update: {
        lessonId,
        claim: mistake.claim,
        prompt: mistake.prompt,
        explanation: mistake.explanation,
        takeaway: mistake.takeaway,
        order: mistake.order,
        active: true,
      },
      create: {
        id: mistake.id,
        lessonId,
        claim: mistake.claim,
        prompt: mistake.prompt,
        explanation: mistake.explanation,
        takeaway: mistake.takeaway,
        order: mistake.order,
        active: true,
      },
    });

    for (const option of mistake.options) {
      const optionKey = `${mistake.id}__o${option.order}`;
      await prisma.petMistakeOption.upsert({
        where: { id: optionKey },
        update: {
          mistakeId: mistake.id,
          text: option.text,
          isCorrect: option.isCorrect,
          order: option.order,
        },
        create: {
          id: optionKey,
          mistakeId: mistake.id,
          text: option.text,
          isCorrect: option.isCorrect,
          order: option.order,
        },
      });
    }
  }
  console.log(`  - ${PET_MISTAKE_SEED.length} pet misconceptions ready`);

  // Demo accounts — development and E2E only. Never use these passwords in
  // production; the README lists them and says so explicitly.
  const demoPasswordHash = await bcrypt.hash("narm-dev-1405", 12);
  const demoUsers = [
    { email: "learner@narm.dev", name: "یادگیرندهٔ نمونه", role: Role.LEARNER },
    { email: "teacher@narm.dev", name: "معلم نمونه", role: Role.TEACHER },
    { email: "admin@narm.dev", name: "مدیر نمونه", role: Role.ADMIN },
  ];

  for (const demoUser of demoUsers) {
    await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        role: demoUser.role,
        passwordHash: demoPasswordHash,
      },
      create: {
        email: demoUser.email,
        name: demoUser.name,
        role: demoUser.role,
        passwordHash: demoPasswordHash,
      },
    });
    console.log(`  - demo user "${demoUser.email}" ready`);
  }

  // Backfill base learning evidence for completed attempts created before
  // evidence recording existed. Reusing the exact `quiz:{attempt}:{question}`
  // key keeps this idempotent (`skipDuplicates`) and never changes scoring,
  // XP, streaks or mastery rules.
  const historicalAttempts = await prisma.lessonAttempt.findMany({
    where: { completedAt: { not: null } },
    select: {
      id: true,
      userId: true,
      lessonId: true,
      completedAt: true,
      createdAt: true,
      answers: { select: { questionId: true, isCorrect: true } },
    },
  });
  const evidenceRows = historicalAttempts.flatMap((attempt) =>
    attempt.answers.map((answer) => ({
      userId: attempt.userId,
      lessonId: attempt.lessonId,
      questionId: answer.questionId,
      kind: "APPLY" as const,
      source: "QUIZ_ATTEMPT" as const,
      sourceId: attempt.id,
      eventKey: `quiz:${attempt.id}:${answer.questionId}`,
      isCorrect: answer.isCorrect,
      helpLevel: "NONE" as const,
      occurredAt: attempt.completedAt ?? attempt.createdAt,
    })),
  );
  if (evidenceRows.length > 0) {
    let backfilled = 0;
    for (let index = 0; index < evidenceRows.length; index += 500) {
      const result = await prisma.learningEvidence.createMany({
        data: evidenceRows.slice(index, index + 500),
        skipDuplicates: true,
      });
      backfilled += result.count;
    }
    console.log(
      `  - ${backfilled} learning evidence rows backfilled for historical attempts`,
    );
  }

  console.log(`Seed complete: course "${course.title}"`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
