/**
 * Quiz variant selection — pure, no database imports.
 *
 * A lesson can have several equivalent question sets ("variants"). The next
 * variant is derived from how many attempts the learner already submitted, so
 * the rotation is deterministic: every learner sees the same order and a
 * retry after a network error does not jump to another set.
 */
export function pickVariant(attemptCount: number, variantCount: number): number {
  const count = Number.isFinite(variantCount) ? Math.trunc(variantCount) : 1;
  if (count < 1) return 1;

  const attempts = Number.isFinite(attemptCount)
    ? Math.max(0, Math.trunc(attemptCount))
    : 0;

  return (attempts % count) + 1;
}
