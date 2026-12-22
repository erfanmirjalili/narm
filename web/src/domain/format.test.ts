import { describe, expect, it } from "vitest";
import {
  formatFaDate,
  formatFaDateTime,
  formatFaNumber,
} from "./format";

describe("formatFaNumber", () => {
  it("renders Persian digits and groups thousands", () => {
    expect(formatFaNumber(0)).toBe("۰");
    expect(formatFaNumber(7)).toBe("۷");
    expect(formatFaNumber(1234)).toBe("۱٬۲۳۴");
    expect(formatFaNumber(-25)).toBe("−۲۵");
  });

  it("handles non-finite input without throwing", () => {
    expect(formatFaNumber(Number.NaN)).toBe("۰");
  });
});

describe("Persian admin dates", () => {
  const sample = new Date("2026-12-10T12:00:00.000Z");

  it("formats dates without Latin digits or ISO punctuation", () => {
    const date = formatFaDate(sample);
    expect(date).toMatch(/[۰-۹]/);
    expect(date).not.toMatch(/2026|-/);
  });

  it("formats date-times with Persian digits and a time", () => {
    const stamp = formatFaDateTime(sample);
    expect(stamp).toMatch(/[۰-۹]/);
    expect(stamp).toMatch(/[:٬]/);
    expect(stamp).not.toContain("T");
  });
});
