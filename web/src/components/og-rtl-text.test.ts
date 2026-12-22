import { describe, expect, it } from "vitest";
import { rtlGroups } from "./og-rtl-text";

describe("rtlGroups", () => {
  it("keeps Persian words in their original order", () => {
    expect(rtlGroups("هفتهٔ من در نارم")).toEqual([
      "هفتهٔ",
      "من",
      "در",
      "نارم",
    ]);
  });

  it("groups contiguous Latin and digit runs into one LTR token", () => {
    expect(rtlGroups("+30 XP برای هفته")).toEqual(["+30 XP", "برای", "هفته"]);
    expect(rtlGroups("نارم Arena")).toEqual(["نارم", "Arena"]);
  });

  it("does not join LTR runs separated by Persian words", () => {
    expect(rtlGroups("Caching کش (Caching)")).toEqual([
      "Caching",
      "کش",
      "(Caching)",
    ]);
  });

  it("collapses extra whitespace", () => {
    expect(rtlGroups("  ۷   روز  فعال ")).toEqual(["۷", "روز", "فعال"]);
  });

  it("keeps standalone punctuation attached to the preceding word", () => {
    expect(rtlGroups("تمرکز بعدی: کش توزیع‌شده")).toEqual([
      "تمرکز",
      "بعدی:",
      "کش",
      "توزیع‌شده",
    ]);
    expect(rtlGroups("کوییز، مرور و تمرین")).toEqual([
      "کوییز،",
      "مرور",
      "و",
      "تمرین",
    ]);
  });
});
