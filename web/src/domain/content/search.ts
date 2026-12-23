/**
 * Pure, deterministic content search over published courses and lessons.
 *
 * The catalog is small enough to rank in memory after one query, which keeps
 * Persian normalization and scoring fully testable without PostgreSQL
 * extensions. Query and text go through the same normalizer so Arabic/Persian
 * Yeh/Kaf, diacritics, ZWNJ and Persian/Arabic digits behave consistently.
 */
export const SEARCH_QUERY_MAX_LENGTH = 80;
export const SEARCH_MAX_QUERY_TOKENS = 8;
export const SEARCH_MAX_RESULTS_PER_KIND = 12;

const DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const NON_WORD = /[^\p{L}\p{N}]+/gu;

function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const code = digit.charCodeAt(0);
    if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
    return String(code - 0x0660);
  });
}

/**
 * Normalizes Persian/Arabic text for matching. The visual result is not meant
 * for display; excerpts keep the original text.
 */
export function normalizeSearchText(value: string): string {
  if (!value) return "";

  let result = value.normalize("NFKC");
  result = result
    .replace(/[\u064A\u0649\u0626]/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/[\u0629\u06C0]/g, "ه")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "ا")
    .replace(/\u0624/g, "و")
    .replace(DIACRITICS, "")
    .replace(/[\u200c\u200d]/g, " ");

  return toAsciiDigits(result)
    .toLowerCase()
    .replace(NON_WORD, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits a query into unique normalized tokens, preserving their order. */
export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];

  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const token of normalized.split(" ")) {
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
    if (tokens.length >= SEARCH_MAX_QUERY_TOKENS) break;
  }
  return tokens;
}

export type SearchableLesson = {
  id: string;
  slug: string;
  title: string;
  content: string;
  order: number;
};

export type SearchableCourse = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  lessons: SearchableLesson[];
};

export type CourseSearchHit = {
  kind: "course";
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  description: string | null;
  lessonCount: number;
  score: number;
};

export type LessonSearchHit = {
  kind: "lesson";
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  excerpt: string;
  order: number;
  score: number;
};

export type ContentSearchResult = {
  query: string;
  tokens: string[];
  courses: CourseSearchHit[];
  lessons: LessonSearchHit[];
  truncated: boolean;
};

function containsAll(haystack: string, tokens: string[]): boolean {
  return tokens.every((token) => haystack.includes(token));
}

function scoreCourse(course: SearchableCourse, tokens: string[]): number | null {
  const title = normalizeSearchText(course.title);
  const description = normalizeSearchText(course.description ?? "");
  const haystack = `${title} ${description}`.trim();
  if (!haystack || !containsAll(haystack, tokens)) return null;

  const phrase = tokens.join(" ");
  let score = 0;
  for (const token of tokens) {
    score += title.includes(token) ? 5 : 1;
  }
  if (containsAll(title, tokens)) score += 8;
  if (title === phrase) score += 20;
  else if (tokens.length > 1 && title.includes(phrase)) score += 6;
  if (tokens.length > 1 && haystack.includes(phrase)) score += 2;
  return score;
}

function scoreLesson(lesson: SearchableLesson, tokens: string[]): number | null {
  const title = normalizeSearchText(lesson.title);
  const content = normalizeSearchText(lesson.content);
  const haystack = `${title} ${content}`.trim();
  if (!haystack || !containsAll(haystack, tokens)) return null;

  const phrase = tokens.join(" ");
  let score = 0;
  for (const token of tokens) {
    score += title.includes(token) ? 5 : 1;
  }
  if (containsAll(title, tokens)) score += 7;
  if (title === phrase) score += 18;
  else if (tokens.length > 1 && title.includes(phrase)) score += 5;
  return score;
}

function stripMarkdownForExcerpt(content: string): string {
  return content
    .replace(/```[^\n]*\n?/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~\-\[\]()|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A plain-text excerpt centered near the first matching word. */
export function makeSearchExcerpt(
  content: string,
  tokens: string[],
  maxLength: number = 150,
): string {
  const plain = stripMarkdownForExcerpt(content);
  if (!plain) return "";

  const words = plain.split(" ").filter(Boolean);
  if (words.length === 0) return "";

  let matchIndex = words.findIndex((word) => {
    const normalized = normalizeSearchText(word);
    return tokens.some((token) => normalized.includes(token));
  });
  if (matchIndex < 0) matchIndex = 0;

  const start = Math.max(0, matchIndex - 7);
  const parts: string[] = [];
  let length = 0;

  for (let index = start; index < words.length; index += 1) {
    const word = words[index]!;
    const addition = parts.length === 0 ? word.length : word.length + 1;
    if (parts.length > 0 && length + addition > maxLength) break;
    parts.push(word);
    length += addition;
  }

  let excerpt = parts.join(" ").slice(0, maxLength).trimEnd();
  if (start > 0) excerpt = `… ${excerpt}`;
  if (start + parts.length < words.length) excerpt = `${excerpt} …`;
  return excerpt.trim();
}

/**
 * Returns matching courses and lessons ranked by relevance. Every query token
 * must appear in the course's own text or in a lesson's title/content.
 */
export function searchContent(
  query: string,
  courses: SearchableCourse[],
  limit: number = SEARCH_MAX_RESULTS_PER_KIND,
): ContentSearchResult {
  const trimmed = query.trim();
  const tokens = tokenizeSearchQuery(trimmed);
  if (tokens.length === 0) {
    return { query: trimmed, tokens, courses: [], lessons: [], truncated: false };
  }

  const courseHits: { hit: CourseSearchHit; rank: number }[] = [];
  const lessonHits: { hit: LessonSearchHit; rank: number }[] = [];

  courses.forEach((course, courseIndex) => {
    const courseScore = scoreCourse(course, tokens);
    if (courseScore !== null) {
      courseHits.push({
        hit: {
          kind: "course",
          courseId: course.id,
          courseSlug: course.slug,
          courseTitle: course.title,
          description: course.description,
          lessonCount: course.lessons.length,
          score: courseScore,
        },
        rank: courseIndex,
      });
    }

    course.lessons
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach((lesson, lessonIndex) => {
        const lessonScore = scoreLesson(lesson, tokens);
        if (lessonScore === null) return;
        lessonHits.push({
          hit: {
            kind: "lesson",
            courseId: course.id,
            courseSlug: course.slug,
            courseTitle: course.title,
            lessonId: lesson.id,
            lessonSlug: lesson.slug,
            lessonTitle: lesson.title,
            excerpt: makeSearchExcerpt(lesson.content, tokens),
            order: lesson.order,
            score: lessonScore,
          },
          rank: courseIndex * 10_000 + lessonIndex,
        });
      });
  });

  courseHits.sort(
    (a, b) => b.hit.score - a.hit.score || a.rank - b.rank,
  );
  lessonHits.sort(
    (a, b) => b.hit.score - a.hit.score || a.rank - b.rank,
  );

  const truncated =
    courseHits.length > limit || lessonHits.length > limit;

  return {
    query: trimmed,
    tokens,
    courses: courseHits.slice(0, limit).map(({ hit }) => hit),
    lessons: lessonHits.slice(0, limit).map(({ hit }) => hit),
    truncated,
  };
}
