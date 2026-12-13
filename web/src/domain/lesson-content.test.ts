import { describe, expect, it } from "vitest";
import { splitLessonContent } from "./lesson-content";

describe("splitLessonContent", () => {
  it("drops the leading H1 and splits on level-two headings", () => {
    const parts = splitLessonContent(`# مقیاس‌پذیری چیست؟

مقیاس‌پذیری یعنی پاسخ به بار بیشتر.

## دو روش اصلی

- Vertical Scaling
- Horizontal Scaling

## نکتهٔ مهم

Stateless طراحی کن.`);

    expect(parts.intro).toBe("مقیاس‌پذیری یعنی پاسخ به بار بیشتر.");
    expect(parts.sections).toEqual([
      {
        title: "دو روش اصلی",
        body: "- Vertical Scaling\n- Horizontal Scaling",
      },
      { title: "نکتهٔ مهم", body: "Stateless طراحی کن." },
    ]);
  });

  it("keeps a lesson without level-two headings as one intro", () => {
    const parts = splitLessonContent("# فقط عنوان\n\nمتن درس.");

    expect(parts.intro).toBe("متن درس.");
    expect(parts.sections).toEqual([]);
  });

  it("does not split headings inside fenced code blocks", () => {
    const parts = splitLessonContent(`# عنوان

مقدمه

## نمونه کد

\`\`\`md
## این عنوان نیست
متن کد
\`\`\`

## بخش دوم

متن دوم`);

    expect(parts.sections).toHaveLength(2);
    expect(parts.sections[0].body).toContain("## این عنوان نیست");
    expect(parts.sections[1].title).toBe("بخش دوم");
  });

  it("handles CRLF and skips empty sections", () => {
    const parts = splitLessonContent(
      "# عنوان\r\n\r\nمقدمه\r\n\r\n## خالی\r\n\r\n## پر\r\n\r\nمتن",
    );

    expect(parts.intro).toBe("مقدمه");
    expect(parts.sections).toEqual([{ title: "پر", body: "متن" }]);
  });
});
