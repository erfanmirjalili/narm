import { describe, expect, it } from "vitest";
import {
  makeSearchExcerpt,
  normalizeSearchText,
  searchContent,
  tokenizeSearchQuery,
  type SearchableCourse,
} from "./search";

const courses: SearchableCourse[] = [
  {
    id: "course-1",
    slug: "system-design-basics",
    title: "مبانی طراحی سیستم",
    description: "از مقیاس‌پذیری و تعادل بار تا کش و ایندکس.",
    lessons: [
      {
        id: "lesson-1",
        slug: "caching",
        title: "کش (Caching)",
        content: "کش لایه‌ای برای پاسخ‌های پرتکرار است. TTL را کوتاه نگه دار.",
        order: 2,
      },
      {
        id: "lesson-2",
        slug: "databases-indexing",
        title: "دیتابیس و ایندکس (Databases & Indexing)",
        content: "ایندکس یک ساختار کمکی برای جست‌وجوی سریع‌تر است. در جست‌وجوی متن به ایندکس معکوس فکر کن.",
        order: 1,
      },
    ],
  },
  {
    id: "course-2",
    slug: "advanced-systems",
    title: "سیستم‌های پیشرفته",
    description: "کش توزیع‌شده و صف پیام پیشرفته",
    lessons: [
      {
        id: "lesson-3",
        slug: "queue",
        title: "صف پیام",
        content: "صف پیام فشار را جذب می‌کند.",
        order: 1,
      },
    ],
  },
];

describe("normalizeSearchText", () => {
  it("unifies Arabic and Persian Yeh/Kaf and hamza forms", () => {
    expect(normalizeSearchText("بازي‌سازي")).toBe("بازی سازی");
    expect(normalizeSearchText("كتاب")).toBe("کتاب");
    expect(normalizeSearchText("مسئله")).toBe("مسیله");
    expect(normalizeSearchText("آسایش")).toBe("اسایش");
  });

  it("removes diacritics and tatweel", () => {
    expect(normalizeSearchText("کِشـــیدن")).toBe("کشیدن");
  });

  it("converts Persian and Arabic digits to ASCII and lowercases Latin", () => {
    expect(normalizeSearchText("پاسخ ۴۰۴ و ٤٠٤ NotFound")).toBe(
      "پاسخ 404 و 404 notfound",
    );
  });

  it("collapses punctuation and whitespace", () => {
    expect(normalizeSearchText("  کش،  TTL   و  Cache! ")).toBe("کش ttl و cache");
  });

  it("returns empty for empty or symbol-only input", () => {
    expect(normalizeSearchText("")).toBe("");
    expect(normalizeSearchText("★★★ ...")).toBe("");
  });
});

describe("tokenizeSearchQuery", () => {
  it("returns unique normalized tokens in order", () => {
    expect(tokenizeSearchQuery("كش کش CACHE")).toEqual(["کش", "cache"]);
  });

  it("limits the token count", () => {
    const tokens = tokenizeSearchQuery("a b c d e f g h i j k");
    expect(tokens).toHaveLength(8);
  });
});

describe("searchContent", () => {
  it("returns nothing for an empty query", () => {
    const result = searchContent("   ", courses);
    expect(result).toMatchObject({
      query: "",
      tokens: [],
      courses: [],
      lessons: [],
      truncated: false,
    });
  });

  it("matches normalized Arabic queries against Persian text", () => {
    const result = searchContent("كش", courses);
    expect(result.courses.map((hit) => hit.courseSlug)).toContain(
      "system-design-basics",
    );
    expect(result.lessons.map((hit) => hit.lessonSlug)).toContain("caching");
  });

  it("requires every query token to match (AND semantics)", () => {
    const result = searchContent("کش ایندکس", courses);
    expect(result.courses.map((hit) => hit.courseSlug)).toEqual([
      "system-design-basics",
    ]);
    expect(result.lessons).toHaveLength(0);
  });

  it("ranks title matches above content-only matches", () => {
    const result = searchContent("ایندکس", courses);
    expect(result.courses).toHaveLength(1);
    expect(result.lessons[0]?.lessonSlug).toBe("databases-indexing");
    expect(result.lessons[0]?.excerpt).toContain("ایندکس");
  });

  it("does not match lessons only through their course title", () => {
    const result = searchContent("پیشرفته", courses);
    expect(result.courses.map((hit) => hit.courseSlug)).toEqual([
      "advanced-systems",
    ]);
    // The queue lesson belongs to that course but neither its title nor content
    // mentions "پیشرفته".
    expect(result.lessons).toHaveLength(0);
  });

  it("orders lessons by title relevance and course/lesson order", () => {
    const result = searchContent("کش", courses, 10);
    expect(result.lessons.map((hit) => hit.lessonSlug)).toEqual(["caching"]);

    const tied: SearchableCourse[] = [
      {
        id: "c",
        slug: "c",
        title: "دوره",
        description: null,
        lessons: [
          {
            id: "later",
            slug: "later",
            title: "درس دوم",
            content: "متن مشترک دربارهٔ صف",
            order: 2,
          },
          {
            id: "earlier",
            slug: "earlier",
            title: "درس اول",
            content: "متن مشترک دربارهٔ صف",
            order: 1,
          },
        ],
      },
    ];
    const ordered = searchContent("صف", tied, 10);
    expect(ordered.lessons.map((hit) => hit.lessonSlug)).toEqual([
      "earlier",
      "later",
    ]);
  });

  it("includes excerpt and course context for lesson hits", () => {
    const result = searchContent("TTL", courses);
    const hit = result.lessons[0];
    expect(hit).toMatchObject({
      courseSlug: "system-design-basics",
      courseTitle: "مبانی طراحی سیستم",
      lessonSlug: "caching",
      lessonTitle: "کش (Caching)",
    });
    expect(hit?.excerpt).toContain("TTL");
  });

  it("caps results per kind and reports truncation", () => {
    const many: SearchableCourse[] = [
      {
        id: "c",
        slug: "c",
        title: "کش",
        description: null,
        lessons: Array.from({ length: 5 }, (_, index) => ({
          id: `l-${index}`,
          slug: `lesson-${index}`,
          title: `کش ${index}`,
          content: "کش",
          order: index,
        })),
      },
    ];
    const result = searchContent("کش", many, 2);
    expect(result.lessons).toHaveLength(2);
    expect(result.truncated).toBe(true);
  });

  it("returns exact title matches before partial title matches", () => {
    const result = searchContent("کش", courses, 10);
    expect(result.lessons[0]?.lessonSlug).toBe("caching");
  });
});

describe("makeSearchExcerpt", () => {
  it("strips markdown and centers on the matching word", () => {
    const excerpt = makeSearchExcerpt(
      "## مقدمه\n\nاین یک متن طولانی است که دربارهٔ **تعادل بار** و پخش ترافیک توضیح می‌دهد و سپس به موضوعات دیگر می‌پردازد.",
      ["تعادل"],
      80,
    );
    expect(excerpt).toContain("تعادل بار");
    expect(excerpt).not.toContain("**");
    expect(excerpt).not.toContain("##");
  });

  it("adds ellipses when the excerpt is cut from a longer text", () => {
    const words = Array.from({ length: 80 }, (_, index) => `واژه${index}`);
    words[40] = "هدف";
    const excerpt = makeSearchExcerpt(words.join(" "), ["هدف"], 60);
    expect(excerpt.startsWith("…")).toBe(true);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt).toContain("هدف");
  });

  it("returns an empty string for empty content", () => {
    expect(makeSearchExcerpt("   ", ["کش"])).toBe("");
  });
});
