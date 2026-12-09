import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { generateQuizForLesson } from "../src/server/ai/quiz-generator";

/**
 * Authoring-only quiz generator.
 *
 * Usage:
 *   npm run ai:generate-quiz -- --lesson scalability
 *   npm run ai:generate-quiz -- --lesson caching --variants 2 --questions 3 --json
 *
 * The mock provider is the default, so this works with no API key. Repeat runs
 * with the same input return the cached row instead of calling the provider.
 */
function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function optionalInt(name: string): number | undefined {
  const raw = argValue(name);
  if (raw === undefined) return undefined;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be an integer.`);
  }
  return value;
}

async function main() {
  const lessonSlug = argValue("--lesson") ?? process.argv[2];
  if (!lessonSlug) {
    console.error(
      "Usage: npm run ai:generate-quiz -- --lesson <slug> [--variants 2] [--questions 2] [--json]",
    );
    process.exitCode = 1;
    return;
  }

  const result = await generateQuizForLesson(lessonSlug, {
    variants: optionalInt("--variants"),
    questionsPerVariant: optionalInt("--questions"),
  });

  const questionCount = result.quiz.variants.reduce(
    (total, variant) => total + variant.questions.length,
    0,
  );

  console.log(
    `${result.cached ? "Cached" : "Generated"} quiz for "${lessonSlug}" ` +
      `with ${result.provider}/${result.model}: ` +
      `${result.quiz.variants.length} variant(s), ${questionCount} question(s).`,
  );
  console.log(`cacheKey: ${result.cacheKey}`);

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(result.quiz, null, 2));
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
