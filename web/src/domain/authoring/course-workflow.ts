/**
 * Pure course lifecycle rules (S3-E).
 *
 * `Course.status` is the source of truth for both visibility and the authoring
 * workflow. This module keeps the transition table, the labels and the
 * "can I edit this?" rules in one place so the UI, server actions and tests
 * cannot disagree.
 */

import type { CourseStatus } from "@prisma/client";

export const COURSE_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "UNPUBLISHED",
  "REJECTED",
] as const satisfies readonly CourseStatus[];

export type CourseAction = "submit" | "approve" | "reject" | "unpublish";

const TRANSITIONS: Record<CourseAction, Partial<Record<CourseStatus, CourseStatus>>> = {
  submit: {
    DRAFT: "PENDING_REVIEW",
    REJECTED: "PENDING_REVIEW",
    UNPUBLISHED: "PENDING_REVIEW",
  },
  approve: { PENDING_REVIEW: "PUBLISHED" },
  reject: { PENDING_REVIEW: "DRAFT" },
  unpublish: { PUBLISHED: "UNPUBLISHED" },
};

export const STATUS_LABELS: Record<CourseStatus, string> = {
  DRAFT: "پیش‌نویس",
  PENDING_REVIEW: "در انتظار بازبینی",
  PUBLISHED: "منتشرشده",
  UNPUBLISHED: "لغو انتشار",
  REJECTED: "ردشده",
};

export const STATUS_TONES: Record<CourseStatus, string> = {
  DRAFT: "bg-surface-2 text-ink-soft",
  PENDING_REVIEW: "bg-warn-soft text-warn-ink",
  PUBLISHED: "bg-accent-soft text-accent-ink",
  UNPUBLISHED: "bg-surface-2 text-muted",
  REJECTED: "bg-danger-soft text-danger-ink",
};

/** The status after `action`, or `null` when the transition is illegal. */
export function nextStatus(
  current: CourseStatus,
  action: CourseAction,
): CourseStatus | null {
  return TRANSITIONS[action][current] ?? null;
}

export function canTransition(current: CourseStatus, action: CourseAction): boolean {
  return nextStatus(current, action) !== null;
}

/** Teachers may change content only when learners cannot see it. */
export function isEditable(status: CourseStatus): boolean {
  return status === "DRAFT" || status === "REJECTED" || status === "UNPUBLISHED";
}

/** Only published courses are visible to learners. */
export function isLearnerVisible(status: CourseStatus): boolean {
  return status === "PUBLISHED";
}

export function canSubmit(status: CourseStatus): boolean {
  return canTransition(status, "submit");
}
