import { describe, expect, it } from "vitest";
import {
  CALIBRATION_GAP_THRESHOLD,
  CONFIDENCE_LEVELS,
  CONFIDENCE_META,
  calibrationFor,
  isConfidenceLevel,
  normalizeConfidence,
} from "./calibration";

describe("confidence normalization", () => {
  it("accepts only the three integer levels", () => {
    expect(CONFIDENCE_LEVELS).toEqual([1, 2, 3]);
    expect(isConfidenceLevel(1)).toBe(true);
    expect(isConfidenceLevel(2)).toBe(true);
    expect(isConfidenceLevel(3)).toBe(true);
    expect(isConfidenceLevel(0)).toBe(false);
    expect(isConfidenceLevel(4)).toBe(false);
    expect(isConfidenceLevel("1")).toBe(false);
  });

  it("normalizes numbers and numeric strings, rejecting anything else", () => {
    expect(normalizeConfidence(1)).toBe(1);
    expect(normalizeConfidence("3")).toBe(3);
    expect(normalizeConfidence("2")).toBe(2);
    for (const value of [null, undefined, 0, 4, 1.5, "1.5", "abc", "", NaN, {}]) {
      expect(normalizeConfidence(value)).toBeNull();
    }
  });
});

describe("calibrationFor", () => {
  it("reports insufficient data for zero or one rated answer", () => {
    const none = calibrationFor([
      { isCorrect: true },
      { isCorrect: false, confidence: null },
    ]);
    expect(none.rated).toBe(0);
    expect(none.tone).toBe("insufficient");
    expect(none.gap).toBe(0);

    const one = calibrationFor([{ isCorrect: true, confidence: 3 }]);
    expect(one.rated).toBe(1);
    expect(one.actualAccuracy).toBe(100);
    expect(one.expectedAccuracy).toBe(CONFIDENCE_META[3].expected);
    expect(one.tone).toBe("insufficient");
  });

  it("flags overconfidence and counts confident wrong answers", () => {
    const result = calibrationFor([
      { isCorrect: false, confidence: 3 },
      { isCorrect: false, confidence: 3 },
    ]);
    expect(result.rated).toBe(2);
    expect(result.actualAccuracy).toBe(0);
    expect(result.expectedAccuracy).toBe(100);
    expect(result.gap).toBe(-100);
    expect(result.tone).toBe("overconfident");
    expect(result.highConfidenceWrong).toBe(2);
  });

  it("flags underconfidence and counts low-confidence correct answers", () => {
    const result = calibrationFor([
      { isCorrect: true, confidence: 1 },
      { isCorrect: true, confidence: 1 },
    ]);
    expect(result.actualAccuracy).toBe(100);
    expect(result.expectedAccuracy).toBe(CONFIDENCE_META[1].expected);
    expect(result.gap).toBe(100 - CONFIDENCE_META[1].expected);
    expect(result.tone).toBe("underconfident");
    expect(result.lowConfidenceCorrect).toBe(2);
  });

  it("calls a small gap balanced", () => {
    // Three level-1 answers with one correct: expected 33, actual 33.
    const result = calibrationFor([
      { isCorrect: true, confidence: 1 },
      { isCorrect: false, confidence: 1 },
      { isCorrect: false, confidence: 1 },
    ]);
    expect(result.actualAccuracy).toBe(33);
    expect(result.expectedAccuracy).toBe(33);
    expect(Math.abs(result.gap)).toBeLessThan(CALIBRATION_GAP_THRESHOLD);
    expect(result.tone).toBe("balanced");
  });

  it("builds one bucket per level and ignores unrated answers", () => {
    const result = calibrationFor([
      { isCorrect: true, confidence: 1 },
      { isCorrect: false, confidence: 1 },
      { isCorrect: true, confidence: 2 },
      { isCorrect: true, confidence: 3 },
      { isCorrect: false },
    ]);
    expect(result.rated).toBe(4);
    expect(result.buckets.map((bucket) => bucket.level)).toEqual([1, 2, 3]);
    const [low, mid, high] = result.buckets;
    expect(low).toMatchObject({ answers: 2, correct: 1, accuracy: 50, expected: 33 });
    expect(mid).toMatchObject({ answers: 1, correct: 1, accuracy: 100, expected: 66 });
    expect(high).toMatchObject({ answers: 1, correct: 1, accuracy: 100, expected: 100 });
  });

  it("keeps every message advisory", () => {
    for (const answers of [
      [],
      [{ isCorrect: false, confidence: 3 }, { isCorrect: false, confidence: 3 }],
      [{ isCorrect: true, confidence: 1 }, { isCorrect: true, confidence: 1 }],
      [{ isCorrect: true, confidence: 1 }, { isCorrect: false, confidence: 1 }, { isCorrect: false, confidence: 1 }],
    ]) {
      const result = calibrationFor(answers);
      expect(result.body).toContain("XP");
      expect(result.title.length).toBeGreaterThan(0);
    }
  });
});
