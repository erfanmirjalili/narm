import { describe, expect, it } from "vitest";
import { course, type SeedQuestion } from "./seed-data";

function variantGroups(questions: SeedQuestion[]) {
  const groups = new Map<number, SeedQuestion[]>();
  for (const question of questions) {
    const variant = question.variant ?? 1;
    const group = groups.get(variant) ?? [];
    group.push(question);
    groups.set(variant, group);
  }
  return new Map([...groups.entries()].sort(([a], [b]) => a - b));
}

function typeCounts(questions: SeedQuestion[]): Record<string, number> {
  return questions.reduce<Record<string, number>>((counts, question) => {
    counts[question.type] = (counts[question.type] ?? 0) + 1;
    return counts;
  }, {});
}

describe("seed content invariants", () => {
  it("gives every lesson at least two quiz variants", () => {
    for (const lesson of course.lessons) {
      const groups = variantGroups(lesson.questions);
      expect(groups.size, `${lesson.slug} variant count`).toBeGreaterThanOrEqual(2);
      expect([...groups.keys()]).toEqual(
        Array.from({ length: groups.size }, (_, index) => index + 1),
      );
    }
  });

  it("keeps all variants of a lesson equivalent in size and type mix", () => {
    for (const lesson of course.lessons) {
      const groups = variantGroups(lesson.questions);
      const reference = groups.get(1)!;
      const referenceCounts = typeCounts(reference);

      for (const [variant, questions] of groups) {
        expect(questions.length, `${lesson.slug} v${variant} size`).toBe(
          reference.length,
        );
        expect(typeCounts(questions), `${lesson.slug} v${variant} types`).toEqual(
          referenceCounts,
        );

        const orders = questions.map((question) => question.order).sort((a, b) => a - b);
        expect(orders, `${lesson.slug} v${variant} orders`).toEqual(
          Array.from({ length: questions.length }, (_, index) => index + 1),
        );
      }
    }
  });

  it("keeps every question valid for scoring", () => {
    for (const lesson of course.lessons) {
      for (const question of lesson.questions) {
        const label = `${lesson.slug} v${question.variant ?? 1} q${question.order}`;

        expect(question.prompt.trim(), `${label} prompt`).not.toBe("");
        expect(question.explanation.trim(), `${label} explanation`).not.toBe("");

        if (question.type === "SHORT_TEXT") {
          expect(question.options, `${label} options`).toHaveLength(0);
          expect(
            question.acceptedAnswers?.filter((answer) => answer.trim().length > 0),
            `${label} accepted answers`,
          ).not.toHaveLength(0);
        } else {
          const correct = question.options.filter((option) => option.isCorrect);
          expect(correct, `${label} correct options`).toHaveLength(1);
          expect(question.options.length, `${label} option count`).toBeGreaterThanOrEqual(2);

          const optionOrders = question.options.map((option) => option.order).sort((a, b) => a - b);
          expect(optionOrders, `${label} option orders`).toEqual(
            Array.from({ length: question.options.length }, (_, index) => index + 1),
          );
        }
      }
    }
  });

  it("rewards every lesson with positive XP", () => {
    for (const lesson of course.lessons) {
      expect(lesson.xpReward, lesson.slug).toBeGreaterThan(0);
    }
  });
});
