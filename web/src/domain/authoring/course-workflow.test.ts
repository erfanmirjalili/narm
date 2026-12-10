import { describe, expect, it } from "vitest";
import {
  canSubmit,
  canTransition,
  COURSE_STATUSES,
  isEditable,
  isLearnerVisible,
  nextStatus,
  STATUS_LABELS,
} from "./course-workflow";

describe("course workflow transitions", () => {
  it("covers every declared status with a label", () => {
    for (const status of COURSE_STATUSES) {
      expect(STATUS_LABELS[status].length).toBeGreaterThan(0);
    }
  });

  it("submits drafts, rejected and unpublished courses for review", () => {
    expect(nextStatus("DRAFT", "submit")).toBe("PENDING_REVIEW");
    expect(nextStatus("REJECTED", "submit")).toBe("PENDING_REVIEW");
    expect(nextStatus("UNPUBLISHED", "submit")).toBe("PENDING_REVIEW");
    expect(canSubmit("DRAFT")).toBe(true);
    expect(canSubmit("PENDING_REVIEW")).toBe(false);
  });

  it("only approves a pending course", () => {
    expect(nextStatus("PENDING_REVIEW", "approve")).toBe("PUBLISHED");
    expect(nextStatus("DRAFT", "approve")).toBeNull();
    expect(canTransition("PUBLISHED", "approve")).toBe(false);
  });

  it("rejects back to draft and unpublishes a live course", () => {
    expect(nextStatus("PENDING_REVIEW", "reject")).toBe("DRAFT");
    expect(nextStatus("DRAFT", "reject")).toBeNull();
    expect(nextStatus("PUBLISHED", "unpublish")).toBe("UNPUBLISHED");
    expect(nextStatus("UNPUBLISHED", "unpublish")).toBeNull();
  });

  it("allows edits only while learners cannot see the course", () => {
    expect(isEditable("DRAFT")).toBe(true);
    expect(isEditable("REJECTED")).toBe(true);
    expect(isEditable("UNPUBLISHED")).toBe(true);
    expect(isEditable("PENDING_REVIEW")).toBe(false);
    expect(isEditable("PUBLISHED")).toBe(false);
  });

  it("shows only published courses to learners", () => {
    expect(COURSE_STATUSES.filter(isLearnerVisible)).toEqual(["PUBLISHED"]);
  });
});
