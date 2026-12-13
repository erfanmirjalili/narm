/**
 * Splits lesson Markdown into a short intro plus one card per `##` heading.
 *
 * The lesson page renders the `#` title itself, so the leading H1 is dropped.
 * Only level-two headings start a new card; `##` inside fenced code blocks is
 * left untouched. If the lesson has no `##` headings the whole body becomes
 * the intro, which keeps old lessons working.
 */
export type LessonSection = {
  title: string;
  body: string;
};

export type LessonContentParts = {
  intro: string;
  sections: LessonSection[];
};

const H1 = /^#\s+(.+)$/;
const H2 = /^##\s+(.+)$/;

function stripLeadingTitle(raw: string): string {
  const lines = raw.split("\n");
  let index = 0;

  while (index < lines.length && lines[index].trim() === "") index += 1;
  if (index >= lines.length || !H1.test(lines[index])) {
    return lines.join("\n").trim();
  }

  index += 1;
  while (index < lines.length && lines[index].trim() === "") index += 1;
  return lines.slice(index).join("\n").trim();
}

function pushSection(
  sections: LessonSection[],
  title: string,
  lines: string[],
) {
  const body = lines.join("\n").trim();
  if (body) sections.push({ title, body });
}

export function splitLessonContent(markdown: string): LessonContentParts {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const introLines: string[] = [];
  const sections: LessonSection[] = [];

  let currentTitle: string | null = null;
  let currentLines: string[] = [];
  let fence: "`" | "~" | null = null;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0] as "`" | "~";
      if (!fence) fence = marker;
      else if (marker === fence) fence = null;
    }

    const heading = fence ? null : line.match(H2);
    if (heading) {
      if (currentTitle !== null) {
        pushSection(sections, currentTitle, currentLines);
      }
      currentTitle = heading[1].trim();
      currentLines = [];
      continue;
    }

    if (currentTitle !== null) currentLines.push(line);
    else introLines.push(line);
  }

  if (currentTitle !== null) {
    pushSection(sections, currentTitle, currentLines);
  }

  return {
    intro: stripLeadingTitle(introLines.join("\n")),
    sections,
  };
}
