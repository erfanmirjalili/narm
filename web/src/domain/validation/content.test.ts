import { describe, expect, it } from "vitest";
import {
  courseRatingInputSchema,
  reportInputSchema,
  reportResolutionSchema,
  searchQuerySchema,
} from "./content";

describe("reportInputSchema", () => {
  const valid = {
    targetType: "COURSE",
    courseSlug: "system-design-basics",
    reason: "INAPPROPRIATE",
    note: "",
  };

  it("accepts a course report without a note", () => {
    const parsed = reportInputSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.note).toBe("");
      expect(parsed.data.lessonSlug).toBe("");
    }
  });

  it("accepts a lesson report with note", () => {
    const parsed = reportInputSchema.safeParse({
      ...valid,
      targetType: "LESSON",
      lessonSlug: "caching",
      reason: "MISLEADING",
      note: "  مثال اشتباه است.  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.note).toBe("مثال اشتباه است.");
  });

  it("requires lessonSlug for lesson reports", () => {
    const parsed = reportInputSchema.safeParse({
      ...valid,
      targetType: "LESSON",
      lessonSlug: "",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an unknown reason and overly long notes", () => {
    expect(
      reportInputSchema.safeParse({ ...valid, reason: "BAD" }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({ ...valid, note: "x".repeat(501) }).success,
    ).toBe(false);
  });
});

describe("courseRatingInputSchema", () => {
  it("coerces form strings to integer ratings", () => {
    const parsed = courseRatingInputSchema.safeParse({
      courseSlug: "system-design-basics",
      value: "5",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.value).toBe(5);
  });

  it("rejects out-of-range, fractional and empty ratings", () => {
    for (const value of ["0", "6", "4.5", "", "abc"]) {
      expect(
        courseRatingInputSchema.safeParse({
          courseSlug: "system-design-basics",
          value,
        }).success,
      ).toBe(false);
    }
  });
});

describe("reportResolutionSchema", () => {
  it("accepts resolved/dismissed decisions and rejects open", () => {
    expect(
      reportResolutionSchema.safeParse({
        reportId: "report-1",
        status: "RESOLVED",
        note: "محتوا اصلاح شد.",
      }).success,
    ).toBe(true);
    expect(
      reportResolutionSchema.safeParse({
        reportId: "report-1",
        status: "DISMISSED",
      }).success,
    ).toBe(true);
    expect(
      reportResolutionSchema.safeParse({
        reportId: "report-1",
        status: "OPEN",
      }).success,
    ).toBe(false);
  });
});

describe("searchQuerySchema", () => {
  it("trims and allows an empty query", () => {
    const parsed = searchQuerySchema.safeParse("  ایندکس  ");
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toBe("ایندکس");
    expect(searchQuerySchema.safeParse("").success).toBe(true);
  });

  it("rejects an overlong query", () => {
    expect(searchQuerySchema.safeParse("x".repeat(81)).success).toBe(false);
  });
});
